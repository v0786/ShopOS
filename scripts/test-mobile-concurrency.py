"""P08 M04. Run with python3 scripts/test-mobile-concurrency.py as a non-root user.

Needs initdb, pg_ctl and psql on PATH. No connection URL is accepted. The test
creates a fresh, private Unix-socket-only cluster, with no hosted DB access.
"""
from concurrent.futures import ThreadPoolExecutor
import json
import os
from pathlib import Path
import subprocess
import tempfile
from uuid import uuid4


ROOT = Path(__file__).resolve().parents[1] / 'supabase'
ENV = {key: val for key, val in os.environ.items() if not key.startswith('PG')}
ORG = '10000000-0000-0000-0000-000000000001'
STORE = '12000000-0000-0000-0000-000000000001'
OWNER = '00000000-0000-0000-0000-000000000001'
IDENTITY = f"SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub = '{OWNER}';"


def call(command, repair=False):
    # Commands and UUIDs are synthetic data created locally by this script.
    payload = json.dumps(command).replace("'", "''")
    function = 'post_mobile_repair' if repair else 'post_mobile_command'
    return (f"SELECT public.{function}('{ORG}','{STORE}',"
            f"'{uuid4()}','{payload}'::jsonb);")


def race(sql, command, replay):
    # Client 1 posts a change but keeps the transaction open. Client 2 waits for
    # this marker before trying the same unit. The winner can commit ONLY after
    # PostgreSQL confirms a real waiter blocked by this session's locks.
    first = f"""
        BEGIN; {IDENTITY}
        {command}
        RESET ROLE;
        DO $$ BEGIN
          PERFORM pg_advisory_xact_lock(8, 1);
          FOR i IN 1..500 LOOP
            IF EXISTS (SELECT FROM pg_locks WHERE NOT granted
                       AND pg_backend_pid() = ANY(pg_blocking_pids(pid))) THEN RETURN; END IF;
            PERFORM pg_sleep(0.01);
          END LOOP;
          RAISE EXCEPTION 'Second command did not contend with first';
        END $$;
        COMMIT;
    """
    second = f"""
        BEGIN;
        DO $$ BEGIN
          FOR i IN 1..500 LOOP
            IF EXISTS (SELECT FROM pg_locks WHERE locktype = 'advisory'
                       AND granted AND classid = 8 AND objid = 1 AND objsubid = 2) THEN RETURN; END IF;
            PERFORM pg_sleep(0.01);
          END LOOP;
          RAISE EXCEPTION 'First command did not post';
        END $$;
        {IDENTITY}
        {replay}
        COMMIT;
    """
    with ThreadPoolExecutor(max_workers=2) as pool:
        winner = pool.submit(sql, first)
        waiter = pool.submit(sql, second, False)
        result = json.loads(winner.result().stdout)
        if result['duplicate']:
            raise AssertionError('First command should be new')
        attempt = waiter.result()
        if command == replay:
            attempt.check_returncode()
            retry = json.loads(attempt.stdout)
            if not retry['duplicate'] or retry['saleId'] != result['saleId']:
                raise AssertionError('Concurrent retry did not resolve to the original sale')
        elif not attempt.returncode or '23514' not in attempt.stderr:
            raise AssertionError(f'Expected conflicting command rejection, got {attempt}')
        return result


def scenario(sql):
    sql(f"""
      INSERT INTO public.workspace_configuration
        (organization_id, industry, modules, owner_name, payment_methods)
      VALUES ('{ORG}', 'mobile', ARRAY['catalogue','stock','purchases','sales','crm'],
              'QA Owner', ARRAY['cash']);
    """)

    def post(**command):
        return json.loads(sql(f"BEGIN; {IDENTITY} {call(command)} COMMIT;").stdout)

    product = post(action='product', name='QA handset', brand='Test', model='Case A',
                   tracking='imei', warrantyMonths=12, sellingPrice='199.99')['productId']
    supplier = post(action='supplier', name='QA supplier')['supplierId']
    customer = post(action='customer', name='QA buyer')['customerId']
    # A second piece stays available during the first race: a quantity check
    # alone cannot protect the IMEI.
    post(action='purchase', supplierId=supplier, invoiceNumber='QA-P08-1',
         invoiceDate='2026-12-23', lines=[
             dict(productId=product, quantity=1, unitCost='100.00', imei=imei)
             for imei in ('000000000000001', '000000000000002')
         ])
    units = sql("SELECT id FROM public.inventory_units ORDER BY imei;").stdout.splitlines()
    if len(units) != 2:
        raise AssertionError('Purchase failed to register both tracked units')
    sales = []
    for index, unit in enumerate(units, start=1):
        sale = dict(action='sale', cash='199.99', customerId=customer, lines=[
            dict(productId=product, quantity=1, unitId=unit)
        ])
        command = call(sale)
        result = race(sql, command, call(sale) if index == 1 else command)
        sales.append(result['saleId'])
        balanced = sql(f"""
          SELECT (SELECT count(*) FROM public.sales) = {index}
             AND (SELECT count(*) FROM public.sale_invoices) = {index}
             AND (SELECT count(*) FROM public.sale_payments WHERE status = 'confirmed') = {index}
             AND (SELECT count(*) FROM public.mobile_warranties) = {index}
             AND (SELECT count(*) FROM public.inventory_units WHERE status = 'sold') = {index}
             AND (SELECT quantity_on_hand FROM public.store_inventory) = 2 - {index}
             AND (SELECT sum(quantity_delta) FROM public.stock_movements) = 2 - {index};
        """).stdout.strip()
        if balanced != 't':
            raise AssertionError('Sale, invoice, payment, warranty or stock diverged')
    print('M04 PASS: separate checkout rejected, concurrent replay deduplicated, ledgers balanced.')
    for index, sale_id in enumerate(sales):
        line = sql(f"SELECT id FROM public.sale_lines WHERE sale_id='{sale_id}';").stdout.strip()
        job = call(dict(action='create', customerId=customer, saleLineId=line,
                        device='QA handset', condition='Intact', issue='No audio'), repair=True)
        refund = call(dict(action='return', saleId=sale_id, saleLineId=line,
                           disposition='restock', reason='QA return'))
        race(sql, job, refund) if index == 0 else race(sql, refund, job)
    if sql("""
        SELECT (SELECT count(*) FROM public.mobile_repair_jobs) = 1
           AND (SELECT count(*) FROM public.sale_returns) = 1
           AND (SELECT sum(amount) FROM public.sale_refunds) = 199.99
           AND (SELECT quantity_on_hand FROM public.store_inventory) = 1
           AND NOT EXISTS (SELECT FROM public.mobile_repair_jobs
                           JOIN public.sale_return_lines USING (sale_line_id));
    """).stdout.strip() != 't':
        raise AssertionError('A blocked repair or return left inconsistent records')
    print('M04 PASS: an open repair and a device return exclude one another in both race orders.')


def main():
    with tempfile.TemporaryDirectory(prefix='p08-') as temp:
        data = Path(temp) / 'db'
        control = ['pg_ctl', '-D', data, '-w', '-t', '30']
        client = ['psql', '-XwqAt', '-h', data, '-p', '55432', '-U', 'shopos',
                  '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-v', 'VERBOSITY=verbose']

        def sql(statement, check=True):
            result = subprocess.run(client, input=statement, text=True, env=ENV,
                                    capture_output=True, timeout=30)
            if check and result.returncode:
                raise RuntimeError(result.stderr)
            return result

        subprocess.run(['initdb', '--no-sync', '-U', 'shopos', '--auth-local=trust',
                        '--auth-host=reject', '-D', data, '-E', 'UTF8', '--locale=C'],
                       check=True, env=ENV, stdout=subprocess.DEVNULL)
        try:
            subprocess.run(control + ['-o', "-h '' -k . -p 55432 -F", '-l',
                                      Path(temp) / 'postgres.log', 'start'], check=True, env=ENV)
            files = [ROOT / 'tests/bootstrap.sql', *sorted((ROOT / 'migrations').glob('*.sql')),
                     ROOT / 'seed.sql']
            sql('SET client_min_messages = warning;\n' +
                '\n'.join(file.read_text(encoding='utf8') for file in files))
            scenario(sql)
        finally:
            if (data / 'postmaster.pid').exists():
                subprocess.run(control + ['-m', 'immediate', 'stop'], check=True, env=ENV)


if __name__ == '__main__':
    main()
