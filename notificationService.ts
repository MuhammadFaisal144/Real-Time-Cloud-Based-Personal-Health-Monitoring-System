/**
 * Service to handle health alerts via Email and WhatsApp.
 * In a production environment, these would call a backend API or a service like Twilio/EmailJS.
 */

export interface AlertConfig {
  whatsapp: string;
}

export interface HealthMetrics {
  heartRate: number;
  systolic: number;
  diastolic: number;
  spO2: number;
}

export const checkHealthAlerts = (metrics: HealthMetrics) => {
  const alerts: string[] = [];

  // Heart Rate: < 60 or > 100
  if (metrics.heartRate < 60) alerts.push(`Critical Low Heart Rate: ${metrics.heartRate} BPM`);
  if (metrics.heartRate > 100) alerts.push(`Critical High Heart Rate: ${metrics.heartRate} BPM`);

  // BP Sys: < 90 or > 140
  if (metrics.systolic < 90) alerts.push(`Critical Low Systolic BP: ${metrics.systolic} mmHg`);
  if (metrics.systolic > 140) alerts.push(`Critical High Systolic BP: ${metrics.systolic} mmHg`);

  // BP Dia: < 60 or > 90
  if (metrics.diastolic < 60) alerts.push(`Critical Low Diastolic BP: ${metrics.diastolic} mmHg`);
  if (metrics.diastolic > 90) alerts.push(`Critical High Diastolic BP: ${metrics.diastolic} mmHg`);

  // SpO2: < 80%
  if (metrics.spO2 < 80) alerts.push(`Low Oxygen Saturation (SpO2): ${metrics.spO2}%`);

  return alerts;
};

export const sendNotifications = async (alerts: string[], config: AlertConfig, metrics: HealthMetrics) => {
  if (alerts.length === 0) return;

  try {
    const response = await fetch('/api/notify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        alerts,
        whatsapp: config.whatsapp,
        metrics
      }),
    });

    const result = await response.json();
    
    if (!result.success) {
      throw new Error(result.error || 'Failed to send notification');
    }

    console.log(`[Notification Service] Successfully sent via backend. SID: ${result.sid}`);

    return {
      success: true,
      channels: ['whatsapp'],
      timestamp: new Date().toISOString()
    };
  } catch (error) {
    console.error('[Notification Service] API call failed:', error);
    // Silent fail on frontend to keep app running, but log for dev
    return {
      success: false,
      error: 'Backend API unreachable'
    };
  }
};
