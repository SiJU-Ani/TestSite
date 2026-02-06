const HF_API_KEY = import.meta.env.VITE_HUGGINGFACE_API_KEY;
const HF_PROXY_URL = 'http://localhost:3001/api/huggingface';
const HF_API_URL = 'https://api-inference.huggingface.co/models/mistralai/Mistral-7B-Instruct-v0.2';

export interface TransactionIntent {
  action: 'browse' | 'add_to_cart' | 'checkout' | 'view_cart' | 'view_orders' | 'track_order' | 'help' | 'cancel_order';
  product?: string;
  orderId?: string;
  confidence: number;
}

export async function analyzeUserIntent(message: string): Promise<TransactionIntent> {
  const systemPrompt = `You are a transaction assistant. Analyze the user's message and return ONLY a JSON object with these fields:
{
  "action": one of ["browse", "add_to_cart", "checkout", "view_cart", "view_orders", "track_order", "help", "cancel_order"],
  "product": product name if mentioned (or null),
  "orderId": order ID if mentioned (or null),
  "confidence": confidence score 0-1
}

Examples:
User: "I want to buy a MacBook" -> {"action": "add_to_cart", "product": "MacBook", "orderId": null, "confidence": 0.9}
User: "Show me my orders" -> {"action": "view_orders", "product": null, "orderId": null, "confidence": 0.95}
User: "Where is order #12345?" -> {"action": "track_order", "product": null, "orderId": "12345", "confidence": 0.9}

User message: "${message}"
Return ONLY the JSON object:`;

  try {
    const response = await fetch(HF_PROXY_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        inputs: systemPrompt,
        parameters: {
          max_new_tokens: 150,
          temperature: 0.3,
          return_full_text: false,
        },
      }),
    });

    if (!response.ok) {
      throw new Error('HF API request failed');
    }

    const result = await response.json();
    const generatedText = result[0]?.generated_text || '';
    
    // Extract JSON from response
    const jsonMatch = generatedText.match(/\{[^}]+\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    
    // Fallback to rule-based
    return analyzeWithRules(message);
  } catch (error) {
    console.error('HF API error, using fallback:', error);
    return analyzeWithRules(message);
  }
}

function analyzeWithRules(message: string): TransactionIntent {
  const lower = message.toLowerCase();
  
  if (lower.includes('order') && (lower.includes('my') || lower.includes('view') || lower.includes('show'))) {
    return { action: 'view_orders', confidence: 0.8 };
  }
  
  if (lower.includes('track') || lower.includes('where is')) {
    const orderMatch = lower.match(/#?(\d+)/);
    return { 
      action: 'track_order', 
      orderId: orderMatch ? orderMatch[1] : undefined,
      confidence: 0.8 
    };
  }
  
  if (lower.includes('cancel') && lower.includes('order')) {
    const orderMatch = lower.match(/#?(\d+)/);
    return { 
      action: 'cancel_order', 
      orderId: orderMatch ? orderMatch[1] : undefined,
      confidence: 0.8 
    };
  }
  
  if (lower.includes('checkout') || lower.includes('buy') || lower.includes('purchase')) {
    return { action: 'checkout', confidence: 0.85 };
  }
  
  if (lower.includes('cart') || lower.includes('basket')) {
    return { action: 'view_cart', confidence: 0.85 };
  }
  
  if (lower.includes('add') || lower.includes('get')) {
    return { action: 'add_to_cart', confidence: 0.7 };
  }
  
  if (lower.includes('gaming') || lower.includes('business') || lower.includes('show')) {
    return { action: 'browse', confidence: 0.75 };
  }
  
  return { action: 'help', confidence: 0.5 };
}

export async function generateSmartResponse(
  userMessage: string,
  context: { cartItems: number; totalPrice: number; userName?: string }
): Promise<string> {
  const prompt = `You are a friendly e-commerce assistant for a laptop store. 
Cart Status: ${context.cartItems} items, Total: $${context.totalPrice}
User: ${userMessage}

Provide a helpful, concise response (max 2 sentences). Be friendly and guide them to next steps.
Response:`;

  try {
    const response = await fetch(HF_PROXY_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        inputs: prompt,
        parameters: {
          max_new_tokens: 100,
          temperature: 0.7,
          return_full_text: false,
        },
      }),
    });

    if (response.ok) {
      const result = await response.json();
      return result[0]?.generated_text?.trim() || 'How can I help you today?';
    }
  } catch (error) {
    console.error('Smart response generation failed:', error);
  }

  return 'How can I help you with your laptop purchase today?';
}
