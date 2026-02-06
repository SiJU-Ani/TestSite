import express from 'express';
import cors from 'cors';

const app = express();
const PORT = 3001;

const HF_API_KEY = process.env.HF_API_KEY;
const HF_API_URL = 'https://api-inference.huggingface.co/models/mistralai/Mistral-7B-Instruct-v0.2';

// Middleware
app.use(cors());
app.use(express.json());

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'API proxy server is running' });
});

// Hugging Face proxy endpoint
app.post('/api/huggingface', async (req, res) => {
  try {
    if (!HF_API_KEY) {
      return res.status(500).json({
        error: 'Missing HF_API_KEY environment variable',
        fallback: true
      });
    }

    console.log('Forwarding request to Hugging Face API...');
    
    const response = await fetch(HF_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${HF_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(req.body),
    });

    if (!response.ok) {
      throw new Error(`HF API returned ${response.status}`);
    }

    const data = await response.json();
    console.log('Response from Hugging Face received');
    res.json(data);
  } catch (error) {
    console.error('Error:', error.message);
    res.status(500).json({ 
      error: error.message,
      fallback: true // Signal client to use fallback
    });
  }
});

app.listen(PORT, () => {
  console.log(`✅ API Proxy Server running on http://localhost:${PORT}`);
  console.log(`📡 Hugging Face API: ${HF_API_URL}`);
  console.log(`🔑 API Key loaded`);
});
