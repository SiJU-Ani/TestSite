import { useState, useRef, useEffect } from 'react';
import { MessageCircle, X, Send, Bot, User, ShoppingCart, Sparkles, Package, CheckCircle, XCircle, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useCart } from '@/context/CartContext';
import { useTransactions, Transaction } from '@/context/TransactionContext';
import { products, Product } from '@/data/products';
import { toast } from 'sonner';
import { analyzeUserIntent, generateSmartResponse } from '@/services/huggingface';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  products?: Product[];
  transaction?: Transaction;
  action?: 'added_to_cart' | 'show_products' | 'checkout' | 'show_orders' | 'track_order';
}

const ChatBot = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'assistant',
      content: "Hi! 👋 I'm your AI shopping assistant. I can help you find laptops, manage your cart, track orders, and process transactions. What can I do for you today?",
    },
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { addToCart, items, totalPrice, clearCart } = useCart();
  const { transactions, addTransaction, getTransaction, cancelTransaction } = useTransactions();

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const generateResponse = async (userMessage: string): Promise<Message> => {
    const lowerMessage = userMessage.toLowerCase();
    
    // Use AI to analyze intent
    const intent = await analyzeUserIntent(userMessage);
    
    // Handle transaction-specific actions
    if (intent.action === 'view_orders') {
      if (transactions.length === 0) {
        return {
          id: Date.now().toString(),
          role: 'assistant',
          content: "You don't have any orders yet. Would you like to browse our laptop collection?",
        };
      }
      
      const ordersList = transactions.map((t, idx) => 
        `${idx + 1}. **${t.orderNumber}** - ${t.items.length} item(s) - $${t.totalAmount.toLocaleString()} - Status: ${getStatusEmoji(t.status)} ${t.status.toUpperCase()}`
      ).join('\n');
      
      return {
        id: Date.now().toString(),
        role: 'assistant',
        content: `Here are your recent orders:\n\n${ordersList}\n\nYou can track any order by saying "track order ${transactions[0].orderNumber}"`,
        action: 'show_orders',
      };
    }
    
    if (intent.action === 'track_order') {
      const orderId = intent.orderId || lowerMessage.match(/#?([A-Z0-9-]+)/)?.[1];
      if (!orderId) {
        return {
          id: Date.now().toString(),
          role: 'assistant',
          content: "Please provide an order number. You can say 'track order ORD-12345' or 'where is my order #12345'",
        };
      }
      
      const transaction = getTransaction(orderId);
      if (!transaction) {
        return {
          id: Date.now().toString(),
          role: 'assistant',
          content: `I couldn't find order "${orderId}". Please check the order number and try again.`,
        };
      }
      
      const itemsList = transaction.items.map(i => `• ${i.product.name} (×${i.quantity})`).join('\n');
      return {
        id: Date.now().toString(),
        role: 'assistant',
        content: `📦 **Order ${transaction.orderNumber}**\n\nStatus: ${getStatusEmoji(transaction.status)} **${transaction.status.toUpperCase()}**\nDate: ${transaction.date.toLocaleDateString()}\nTracking: ${transaction.trackingNumber}\n\nItems:\n${itemsList}\n\nTotal: $${transaction.totalAmount.toLocaleString()}`,
        transaction,
        action: 'track_order',
      };
    }
    
    if (intent.action === 'cancel_order') {
      const orderId = intent.orderId || lowerMessage.match(/#?([A-Z0-9-]+)/)?.[1];
      if (!orderId) {
        return {
          id: Date.now().toString(),
          role: 'assistant',
          content: "Please provide an order number to cancel. Say 'cancel order ORD-12345'",
        };
      }
      
      const success = cancelTransaction(orderId);
      if (success) {
        toast.success('Order cancelled successfully');
        return {
          id: Date.now().toString(),
          role: 'assistant',
          content: `✅ Order ${orderId} has been cancelled. Your refund will be processed within 3-5 business days.`,
        };
      } else {
        return {
          id: Date.now().toString(),
          role: 'assistant',
          content: `❌ Unable to cancel order ${orderId}. It may have already shipped or doesn't exist.`,
        };
      }
    }
    
    // Check for greetings
    if (lowerMessage.match(/^(hi|hello|hey|good morning|good afternoon)/)) {
      return {
        id: Date.now().toString(),
        role: 'assistant',
        content: "Hello! 😊 I'm your AI assistant for laptops and orders. I can help you:\n• Browse & buy laptops\n• Track your orders\n• Manage your cart\n\nWhat would you like to do?",
      };
    }

    // Check for checkout intent
    if (intent.action === 'checkout' || lowerMessage.includes('checkout') || lowerMessage.includes('buy') || lowerMessage.includes('purchase')) {
      if (items.length === 0) {
        return {
          id: Date.now().toString(),
          role: 'assistant',
          content: "Your cart is empty! Would you like me to show you some popular laptops? Try 'show gaming laptops' or 'show business laptops'.",
        };
      }
      return {
        id: Date.now().toString(),
        role: 'assistant',
        content: `Perfect! Your cart has ${items.length} item(s) totaling **$${totalPrice.toLocaleString()}**. Click below to complete your purchase! 🎉`,
        action: 'checkout',
      };
    }

    // Check for cart viewing
    if (intent.action === 'view_cart' || lowerMessage.includes('cart') || lowerMessage.includes('what do i have')) {
      if (items.length === 0) {
        return {
          id: Date.now().toString(),
          role: 'assistant',
          content: "Your cart is empty. Let me help you find something! Try 'show gaming laptops' or 'budget laptops'.",
        };
      }
      const cartSummary = items.map(i => `• ${i.product.name} (×${i.quantity}) - $${(i.product.price * i.quantity).toLocaleString()}`).join('\n');
      return {
        id: Date.now().toString(),
        role: 'assistant',
        content: `🛒 **Your Cart**\n\n${cartSummary}\n\n**Total: $${totalPrice.toLocaleString()}**\n\nReady to checkout?`,
      };
    }

    // Check for adding specific product
    const addMatch = lowerMessage.match(/add (.+?) to cart|buy (.+)|get (.+)/);
    if (addMatch || intent.action === 'add_to_cart') {
      const productQuery = (addMatch?.[1] || addMatch?.[2] || addMatch?.[3] || intent.product || '').toLowerCase();
      const foundProduct = products.find(p => 
        p.name.toLowerCase().includes(productQuery) || 
        p.brand.toLowerCase().includes(productQuery)
      );
      
      if (foundProduct) {
        if (foundProduct.inStock) {
          addToCart(foundProduct);
          toast.success(`${foundProduct.name} added to cart!`);
          return {
            id: Date.now().toString(),
            role: 'assistant',
            content: `✅ Added **${foundProduct.name}** to your cart for **$${foundProduct.price.toLocaleString()}**!\n\nContinue shopping or ready to checkout?`,
            action: 'added_to_cart',
          };
        } else {
          return {
            id: Date.now().toString(),
            role: 'assistant',
            content: `Sorry, the ${foundProduct.name} is out of stock. Would you like a similar alternative?`,
          };
        }
      }
    }

    // Check for gaming laptops
    if (lowerMessage.includes('gaming') || lowerMessage.includes('game')) {
      const gamingLaptops = products.filter(p => p.category === 'Gaming');
      return {
        id: Date.now().toString(),
        role: 'assistant',
        content: "Here are our top gaming laptops! Just say 'add [laptop name] to cart' to purchase:",
        products: gamingLaptops,
        action: 'show_products',
      };
    }

    // Check for business/professional laptops
    if (lowerMessage.includes('business') || lowerMessage.includes('work') || lowerMessage.includes('professional')) {
      const businessLaptops = products.filter(p => p.category === 'Business' || p.category === 'Professional');
      return {
        id: Date.now().toString(),
        role: 'assistant',
        content: "Here are our best business laptops:",
        products: businessLaptops,
        action: 'show_products',
      };
    }

    // Check for budget/cheap laptops
    if (lowerMessage.includes('budget') || lowerMessage.includes('cheap') || lowerMessage.includes('affordable')) {
      const budgetLaptops = products.filter(p => p.price < 1500).sort((a, b) => a.price - b.price);
      return {
        id: Date.now().toString(),
        role: 'assistant',
        content: "Here are our most affordable options:",
        products: budgetLaptops,
        action: 'show_products',
      };
    }

    // Check for brand search
    const brands = ['apple', 'dell', 'lenovo', 'asus', 'hp', 'razer', 'microsoft', 'acer'];
    const foundBrand = brands.find(b => lowerMessage.includes(b));
    if (foundBrand) {
      const brandProducts = products.filter(p => p.brand.toLowerCase() === foundBrand);
      return {
        id: Date.now().toString(),
        role: 'assistant',
        content: `Here are our ${foundBrand.charAt(0).toUpperCase() + foundBrand.slice(1)} laptops:`,
        products: brandProducts,
        action: 'show_products',
      };
    }

    // Check for all products
    if (lowerMessage.includes('all') || lowerMessage.includes('show me') || lowerMessage.includes('what do you have')) {
      return {
        id: Date.now().toString(),
        role: 'assistant',
        content: "Here's our laptop collection:",
        products: products.slice(0, 4),
        action: 'show_products',
      };
    }

    // Use AI for custom response
    try {
      const smartResponse = await generateSmartResponse(userMessage, {
        cartItems: items.length,
        totalPrice: totalPrice,
      });
      
      return {
        id: Date.now().toString(),
        role: 'assistant',
        content: smartResponse,
      };
    } catch (error) {
      // Default response
      return {
        id: Date.now().toString(),
        role: 'assistant',
        content: "I can help you:\n• **Browse** - 'Show gaming laptops'\n• **Shop** - 'Add MacBook to cart'\n• **Orders** - 'Track my orders'\n• **Checkout** - 'Complete purchase'\n\nWhat would you like?",
      };
    }
  };
  
  const getStatusEmoji = (status: Transaction['status']): string => {
    const statusEmojis = {
      pending: '⏳',
      processing: '📦',
      shipped: '🚚',
      delivered: '✅',
      cancelled: '❌',
    };
    return statusEmojis[status] || '📋';
  };

  const handleSend = async () => {
    if (!input.trim()) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsTyping(true);

    // Simulate typing delay with AI processing
    try {
      const response = await generateResponse(input);
      setTimeout(() => {
        setMessages(prev => [...prev, response]);
        setIsTyping(false);
      }, 800);
    } catch (error) {
      setMessages(prev => [...prev, {
        id: Date.now().toString(),
        role: 'assistant',
        content: "I'm having trouble processing that. Please try again!",
      }]);
      setIsTyping(false);
    }
  };

  const handleQuickAction = (action: string) => {
    setInput(action);
    setTimeout(() => {
      const fakeEvent = { preventDefault: () => {} } as React.FormEvent;
      handleSend();
    }, 100);
  };

  const handleCheckout = () => {
    const transaction = addTransaction(items, totalPrice);
    
    toast.success('Order placed successfully! 🎉', {
      description: `Order ${transaction.orderNumber} - Total: $${totalPrice.toLocaleString()}`,
    });
    
    clearCart();
    
    setMessages(prev => [...prev, {
      id: Date.now().toString(),
      role: 'assistant',
      content: `🎊 **Order Confirmed!**\n\nOrder Number: **${transaction.orderNumber}**\nTracking: ${transaction.trackingNumber}\nTotal: **$${totalPrice.toLocaleString()}**\n\nYou'll receive a confirmation email shortly. You can track your order anytime by saying "track order ${transaction.orderNumber}"`,
      transaction,
    }]);
  };

  return (
    <>
      {/* Chat toggle button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`fixed bottom-6 right-6 z-50 p-4 rounded-full shadow-glow transition-all duration-300 ${
          isOpen 
            ? 'bg-muted text-muted-foreground rotate-0' 
            : 'bg-primary text-primary-foreground animate-bounce-soft'
        }`}
      >
        {isOpen ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
      </button>

      {/* Chat window */}
      <div
        className={`fixed bottom-24 right-6 z-50 w-[380px] max-w-[calc(100vw-2rem)] bg-card border border-border rounded-2xl shadow-soft-lg overflow-hidden transition-all duration-300 ${
          isOpen 
            ? 'opacity-100 translate-y-0 scale-100' 
            : 'opacity-0 translate-y-4 scale-95 pointer-events-none'
        }`}
      >
        {/* Header */}
        <div className="bg-primary text-primary-foreground p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary-foreground/20 rounded-full">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-semibold">AI Shopping Assistant</h3>
              <p className="text-xs text-primary-foreground/80">Powered by Hugging Face AI</p>
            </div>
          </div>
        </div>

        {/* Messages */}
        <ScrollArea className="h-[400px] p-4" ref={scrollRef}>
          <div className="space-y-4">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex gap-2 ${message.role === 'user' ? 'justify-end' : 'justify-start'} animate-fade-in`}
              >
                {message.role === 'assistant' && (
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <Bot className="h-4 w-4 text-primary" />
                  </div>
                )}
                <div
                  className={`max-w-[80%] p-3 rounded-2xl ${
                    message.role === 'user'
                      ? 'bg-primary text-primary-foreground rounded-br-md'
                      : 'bg-muted text-foreground rounded-bl-md'
                  }`}
                >
                  <p className="text-sm whitespace-pre-line">{message.content}</p>
                  
                  {/* Product cards */}
                  {message.products && (
                    <div className="mt-3 space-y-2">
                      {message.products.map((product) => (
                        <div
                          key={product.id}
                          className="bg-card rounded-lg p-2 border border-border/50"
                        >
                          <div className="flex gap-2">
                            <img
                              src={product.image}
                              alt={product.name}
                              className="w-12 h-12 object-cover rounded"
                            />
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-medium text-foreground truncate">{product.name}</p>
                              <p className="text-xs text-muted-foreground">{product.brand}</p>
                              <p className="text-sm font-bold text-primary">${product.price.toLocaleString()}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Checkout button */}
                  {message.action === 'checkout' && (
                    <Button
                      onClick={handleCheckout}
                      className="mt-3 w-full bg-brand-orange hover:bg-brand-orange/90 text-white"
                      size="sm"
                    >
                      <ShoppingCart className="h-4 w-4 mr-2" />
                      Complete Purchase
                    </Button>
                  )}
                </div>
                {message.role === 'user' && (
                  <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center flex-shrink-0">
                    <User className="h-4 w-4 text-primary-foreground" />
                  </div>
                )}
              </div>
            ))}
            
            {isTyping && (
              <div className="flex gap-2 animate-fade-in">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                  <Bot className="h-4 w-4 text-primary" />
                </div>
                <div className="bg-muted p-3 rounded-2xl rounded-bl-md">
                  <div className="flex gap-1">
                    <span className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              </div>
            )}
          </div>
        </ScrollArea>

        {/* Quick actions */}
        <div className="px-4 pb-2">
          <div className="flex gap-2 overflow-x-auto pb-2">
            {['Show gaming laptops', 'My orders', 'View cart'].map((action) => (
              <button
                key={action}
                onClick={() => handleQuickAction(action)}
                className="px-3 py-1.5 text-xs bg-muted hover:bg-muted/80 rounded-full whitespace-nowrap transition-colors"
              >
                {action}
              </button>
            ))}
          </div>
        </div>

        {/* Input */}
        <div className="p-4 border-t border-border">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex gap-2"
          >
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask me anything..."
              className="flex-1 bg-muted/50 border-0 focus-visible:ring-1 focus-visible:ring-primary"
            />
            <Button type="submit" size="icon" className="bg-primary hover:bg-primary/90">
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </div>
      </div>
    </>
  );
};

export default ChatBot;
