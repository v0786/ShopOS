import type { Locale } from '../../shared/tokens'

export function platformLabels(locale: Locale) {
  const label = (en: string, hi: string, mr: string) => ({ en, hi, mr })[locale]
  return {
    title: label('Platform administration', 'प्लेटफ़ॉर्म प्रबंधन', 'प्लॅटफॉर्म व्यवस्थापन'),
    total: label('Workspaces', 'कार्यस्थान', 'कार्यस्थळे'),
    pending: label('Pending review', 'समीक्षा बाकी', 'पुनरावलोकन बाकी'),
    disabled: label('Disabled', 'निष्क्रिय', 'बंद'),
    enabled: label('Enabled', 'सक्रिय', 'सक्रिय'),
    search: label('Workspace name or slug', 'कार्यस्थान का नाम या स्लग', 'कार्यस्थळाचे नाव किंवा स्लग'),
    plan: label('Plan', 'प्लान', 'योजना'),
    trial: label('Trial ends', 'ट्रायल समाप्ति', 'चाचणी समाप्ती'),
    paid: label('Paid through', 'भुगतान अवधि समाप्ति', 'देय कालावधी समाप्ती'),
    modules: label('Modules', 'मॉड्यूल', 'मॉड्यूल'),
    diagnose: label('Run diagnostics', 'जाँच करें', 'तपासणी करा'),
    enable: label('Enable workspace', 'कार्यस्थान चालू करें', 'कार्यस्थळ सुरू करा'),
    disable: label('Disable workspace', 'कार्यस्थान बंद करें', 'कार्यस्थळ बंद करा'),
    enable_feature: label('Enable module', 'मॉड्यूल चालू करें', 'मॉड्यूल सुरू करा'),
    disable_feature: label('Disable module', 'मॉड्यूल बंद करें', 'मॉड्यूल बंद करा'),
    inventoryWarning: label(
      'This also blocks sales and returns that change stock.',
      'स्टॉक बदलने वाली बिक्री और रिटर्न भी बंद हो जाएँगे।',
      'साठा बदलणारी विक्री आणि परतावे देखील बंद होतील.',
    ),
    reason: label('Audit reason', 'ऑडिट का कारण', 'ऑडिटचे कारण'),
    hint: label('5–300 characters. Omit personal data.', '5–300 अक्षर। निजी डेटा न डालें।', '5–300 अक्षरे. वैयक्तिक माहिती टाकू नका.'),
    confirm: label('Confirm', 'पुष्टि करें', 'पुष्टी करा'),
    stores: label('Active stores', 'सक्रिय दुकानें', 'सक्रिय दुकाने'),
    members: label('Active members', 'सक्रिय सदस्य', 'सक्रिय सदस्य'),
    saved: label('Change confirmed', 'बदलाव की पुष्टि हुई', 'बदलाची पुष्टी झाली'),
    failed: label('Action unconfirmed. Refresh before retrying.', 'पुष्टि नहीं हुई। पुनः प्रयास से पहले रीफ़्रेश करें।', 'पुष्टी झाली नाही. पुन्हा प्रयत्न करण्यापूर्वी रिफ्रेश करा.'),
    next: label('Next', 'अगला', 'पुढे'),
    previous: label('Previous', 'पिछला', 'मागे'),
  }
}
