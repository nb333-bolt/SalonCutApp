
import { GoogleGenAI, Type } from "@google/genai";

/**
 * Creates a fresh instance of the Gemini API using the injected process.env.API_KEY.
 */
const getAI = () => {
  return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
};

export async function enhanceHairstyleWithAI(base64Image: string, hairstyleName: string) {
  const ai = getAI();
  const modelName = 'gemini-2.5-flash-image';

  const prompt = `Task: Photo-Real Identity-Preserved Hair Transformation.
  
  STRICT IDENTITY PRESERVATION PROTOCOL:
  1. PROTECTED REGION: The woman's face (including bone structure, eyes, nose, lips, skin texture, and unique beauty marks) is a PROTECTED ZONE. DO NOT alter, beautify, or modify these pixels.
  2. IDENTICAL MATCH: The face in the output must be a 100% identical match to the input. No changes to age, race, or individual characteristics.
  3. TRANSFORMATION AREA: Apply the style "${hairstyleName}" ONLY to the hair. 
  4. SEAMLESS INTEGRATION: The new hair should wrap naturally around the original face shape, maintaining the same lighting and shadow environment.
  
  Goal: The user must recognize themselves perfectly, only with a different professional hairstyle.`;

  try {
    const response = await ai.models.generateContent({
      model: modelName,
      contents: {
        parts: [
          { inlineData: { data: base64Image, mimeType: 'image/jpeg' } },
          { text: prompt }
        ]
      },
      config: {
        imageConfig: {
          aspectRatio: "1:1"
        }
      }
    });

    if (response.candidates && response.candidates[0].content.parts) {
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          return `data:image/png;base64,${part.inlineData.data}`;
        }
      }
    }
    throw new Error("IMAGE_MISSING");
  } catch (error: any) {
    console.error("Gemini API Error:", error);
    const message = error?.message?.toLowerCase() || "";
    if (message.includes("quota") || message.includes("429")) {
      throw new Error("QUOTA_ERROR");
    }
    throw error;
  }
}

export async function getHairstyleConsultation(base64Image: string) {
  try {
    const ai = getAI();
    const prompt = `Analyze this face. Return ONLY JSON: 
        { "faceShape": "Oval/Square/Round/Heart", "skinTone": "Warm/Cool/Neutral" }`;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: {
        parts: [
          { inlineData: { data: base64Image, mimeType: 'image/jpeg' } },
          { text: prompt }
        ]
      },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            faceShape: {
              type: Type.STRING,
              description: 'The classified shape of the face.',
            },
            skinTone: {
              type: Type.STRING,
              description: 'The classified skin tone.',
            },
          },
          required: ["faceShape", "skinTone"],
        }
      }
    });
    return JSON.parse(response.text || '{}');
  } catch (error) {
    return null;
  }
}
