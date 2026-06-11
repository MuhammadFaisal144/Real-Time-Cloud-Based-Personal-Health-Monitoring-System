import { GoogleGenAI } from "@google/genai";

export interface HealthData {
  heartRate: number;
  systolic: number;
  diastolic: number;
  spO2: number;
}

export const analyzeHealthData = async (data: HealthData): Promise<string> => {
  try {
    // Exact initialization from skill guidelines
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    
    // Exact call pattern from skill
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [{
        parts: [{
          text: `Analyze the following real-time health data synced from wearable sensors:
          Heart Rate: ${data.heartRate} bpm
          Blood Pressure: ${data.systolic}/${data.diastolic} mmHg
          Oxygen Saturation (SpO2): ${data.spO2}%
          
          Provide a professional medical assessment. 
          1. Is it normal?
          2. Are there any risks?
          3. Give 3 specific health suggestions based on these biometrics.
          Keep it concise and empathetic.`
        }]
      }],
    });

    return response.text || "No analysis available.";
  } catch (error: any) {
    console.error("Gemini Frontend Error:", error);
    
    // Handle specific API key errors with guidance per skill
    if (error.message?.includes("API_KEY_INVALID") || error.message?.includes("400") || error.message?.includes("PERMISSION_DENIED")) {
      return "AI Analysis failed: The Gemini API key is invalid or not set. Please update it in the Settings menu (top right) under Secrets/Environment Variables.";
    }
    
    return `Analysis unavailable: ${error.message}. Please check your connection or Gemini API settings in the dashboard.`;
  }
};
