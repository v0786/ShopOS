# Current source index — salon

Pinned to 8c5d0e16e355ddd8e7134e0e3e6c3839c69a31a9. Static TypeScript AST; line numbers may drift after edits. Use the actual source and its callers. Imports include external modules; symbols include local declarations and types. Not a reachability or semantic proof. See [runbook](README.md).

### [`src/industries/salon/components.tsx:1`](../../src/industries/salon/components.tsx#L1) (558 lines)

Imports/re-exports: `react`, `../../shared/ui`, `../../shared/ui/DataTable`, `../../shared/ui/Feedback`, `../../shared/ui/Dialog`, `../../shared/i18n/translations`, `../../shared/tokens`, `./types`

Symbols (declarations, not evidence of behavior):
- L28 local `APPOINTMENT_STATUS_TONE`
- L39 local `APPOINTMENT_STATUS_LABEL`
- L49 export `SalonServiceListProps`
- L53 export `SalonServiceList({ services }: SalonServiceListProps)`
- L104 export `StaffListProps`
- L108 export `StaffList({ staff }: StaffListProps)`
- L141 export `AppointmentBookProps`
- L148 export `AppointmentBook({ locale, services, staff, onBook, }: AppointmentBookProps)`
- L163 local `handleChange(key: keyof SalonAppointmentForm, value: string)`
- L171 local `handleSubmit(e: React.FormEvent)`
- L254 export `AppointmentListProps`
- L261 export `AppointmentList({ appointments, locale, onReschedule, onCancel, }: AppointmentListProps)`
- L344 export `SalonAppProps`
- L348 export `SalonApp({ locale }: SalonAppProps)`
- L439 local `handleBook(form: SalonAppointmentForm)`
- L461 local `formReset()`
- L462 local `setFormReset()`
- L467 local `handleReschedule(id: string)`
- L472 local `handleCancel(id: string)`


### [`src/industries/salon/index.ts:1`](../../src/industries/salon/index.ts#L1) (24 lines)

Imports/re-exports: `./types`, `./components`, `./route`


### [`src/industries/salon/route.tsx:1`](../../src/industries/salon/route.tsx#L1) (66 lines)

Imports/re-exports: `../../app/providers/workspace-provider`, `../../app/router`, `../../shared/ui`, `../../shared/patterns`, `../../shared/i18n/translations`, `../../shared/tokens`, `./components`

Symbols (declarations, not evidence of behavior):
- L16 export `SalonRoute({ locale }: { locale: Locale })`


### [`src/industries/salon/types.ts:1`](../../src/industries/salon/types.ts#L1) (132 lines)

Imports/re-exports: `../../modules/salon/types`

Symbols (declarations, not evidence of behavior):
- L13 export `SalonServiceRow`
- L22 export `StaffRow`
- L28 export `AppointmentRow`
- L41 export `SalonAppointmentForm`
- L52 export `toSalonServiceRow(service: SalonService): SalonServiceRow`
- L64 export `toStaffRow(staff: StaffMember): StaffRow`
- L73 export `toAppointmentRow(appointment: SalonAppointment, staffName: string, serviceName: string \| null): AppointmentRow`
- L92 export `formatSalonPrice(price: number): string`
- L97 export `formatDuration(minutes: number): string`
- L107 export `timeToMinutes(time: string): number`
- L113 export `minutesToTime(minutes: number): string`
- L122 export `validateSalonAppointmentForm(form: SalonAppointmentForm): { ok: boolean error?: string }`
