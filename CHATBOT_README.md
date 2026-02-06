# AI Transaction Chatbot

## Overview
This chatbot uses **Hugging Face AI** to provide intelligent transaction management for the laptop e-commerce platform.

## Features

### 🤖 AI-Powered Conversations
- Natural language understanding via Hugging Face Mistral-7B model
- Context-aware responses based on cart and order status
- Fallback to rule-based system if API is unavailable

### 🛒 Shopping Assistance
- Browse laptops by category (Gaming, Business, Professional)
- Search by brand (Apple, Dell, Lenovo, etc.)
- Add products to cart via natural language commands
- View cart contents and total

### 📦 Transaction Management
- **Place Orders**: Complete checkout and receive order confirmation
- **Track Orders**: Check order status with order number
- **View Order History**: See all past orders
- **Cancel Orders**: Cancel pending/processing orders
- **Order Details**: Get tracking numbers and item lists

## Usage Examples

### Shopping
```
"Show me gaming laptops"
"Add MacBook Pro to cart"
"What's in my cart?"
"I want to checkout"
```

### Order Management
```
"Show my orders"
"Track order ORD-12345"
"Where is my order #12345?"
"Cancel order ORD-12345"
```

## API Configuration

The chatbot uses the Hugging Face Inference API with the following model:
- **Model**: `mistralai/Mistral-7B-Instruct-v0.2`
- **Endpoint**: `https://api-inference.huggingface.co/models/`

### Setup
1. Get your API key from [Hugging Face](https://huggingface.co/settings/tokens)
2. Copy `.env.example` to `.env`
3. Add your API key: `VITE_HUGGINGFACE_API_KEY=your_key_here`

## Transaction States

Orders progress through the following states:
- ⏳ **Pending**: Order placed, awaiting processing
- 📦 **Processing**: Order being prepared
- 🚚 **Shipped**: Order in transit
- ✅ **Delivered**: Order completed
- ❌ **Cancelled**: Order cancelled by user

## Components

### TransactionContext
Manages order state and provides:
- `addTransaction()`: Create new orders
- `getTransaction()`: Retrieve order details
- `updateTransactionStatus()`: Update order status
- `cancelTransaction()`: Cancel orders

### Hugging Face Service
Provides AI capabilities:
- `analyzeUserIntent()`: Determine user action intent
- `generateSmartResponse()`: Create contextual responses

## Quick Actions
The chatbot includes quick action buttons:
- **Show gaming laptops**: Browse gaming category
- **My orders**: View order history
- **View cart**: Check cart contents

## Security
- API key stored in `.env` (git-ignored)
- No sensitive data logged
- Transaction data stored client-side only

## Future Enhancements
- Payment gateway integration
- Email notifications
- Real shipping provider integration
- Multi-language support
- Voice commands
