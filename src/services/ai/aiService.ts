// ============================================================================
// LUMINA AI ASSISTANT SERVICE
// Personalized, sensory-safe, educational AI tutor (never medical diagnosis)
// ============================================================================

export interface AiChatMessage {
  id: string;
  sender: 'STUDENT' | 'LUMINA_AI';
  text: string;
  audioPrompt?: string;
  suggestedActions?: { id: string; label: string; actionType: string }[];
  timestamp: string;
}

class AiService {
  async getInitialGreeting(topic?: string): Promise<AiChatMessage> {
    return {
      id: 'ai_greeting',
      sender: 'LUMINA_AI',
      text: topic
        ? `Hello! I'm your Lumina learning companion. We are exploring "${topic}" together. What would you like help with? There is no rush at all! 🌱`
        : "Hello! I'm Lumina, your friendly study companion. Ask me any question, or tap an option below to explore step-by-step.",
      audioPrompt: topic
        ? `Hello! I'm your Lumina learning companion. We are exploring ${topic} together. What would you like help with?`
        : "Hello! I'm Lumina, your friendly study companion. How can I help you learn today?",
      suggestedActions: [
        { id: 'act_explain', label: 'Explain Again 📖', actionType: 'EXPLAIN' },
        { id: 'act_easier', label: 'Make It Easier ✨', actionType: 'SIMPLIFY' },
        { id: 'act_example', label: 'Show an Example 💡', actionType: 'EXAMPLE' },
        { id: 'act_teacher', label: 'Ask Teacher Sarah 👩‍🏫', actionType: 'TEACHER' },
      ],
      timestamp: 'Just now',
    };
  }

  async sendQuery(
    queryText: string,
    actionType?: string,
    currentQuestion?: string
  ): Promise<AiChatMessage> {
    // Simulated thoughtful delay
    await new Promise((r) => setTimeout(r, 700));

    let replyText = '';
    let audioPrompt = '';

    if (actionType === 'SIMPLIFY') {
      replyText =
        "Let's make this super simple! Think of numbers like colorful building blocks. If you hold 3 blue blocks in your left hand and 2 green blocks in your right hand, when you place them together on a table, count them one by one: 1, 2, 3, 4, 5 blocks!";
      audioPrompt =
        'Think of numbers like building blocks. Three blue blocks plus two green blocks together make five blocks total.';
    } else if (actionType === 'EXAMPLE') {
      replyText =
        "Here is a friendly real-life example: Imagine you have 3 shiny star stickers. Your teacher gives you 2 more star stickers. Now you have 5 shiny star stickers in your notebook! ⭐⭐⭐ + ⭐⭐ = ⭐⭐⭐⭐⭐";
      audioPrompt =
        'If you have three star stickers and get two more, you have five star stickers altogether.';
    } else if (actionType === 'EXPLAIN') {
      replyText =
        'Addition simply means putting groups together to see how many we have in all. You can always count on your fingers or use pictures. Take your time!';
      audioPrompt =
        'Addition means putting groups together. You can always count slowly at your own pace.';
    } else {
      replyText = `That is a wonderful question about ${
        currentQuestion ? 'this activity' : 'learning'
      }! Remember, every great learner discovers things one step at a time. Breaking the problem into smaller visual parts makes everything easier to understand.`;
      audioPrompt =
        'That is a great question. Breaking things into smaller parts makes learning feel calm and clear.';
    }

    return {
      id: 'ai_msg_' + Date.now(),
      sender: 'LUMINA_AI',
      text: replyText,
      audioPrompt,
      suggestedActions: [
        { id: 'act_try', label: 'I Want to Try Now! 🚀', actionType: 'TRY' },
        { id: 'act_another', label: 'Show Another Example 💡', actionType: 'EXAMPLE' },
        { id: 'act_listen', label: 'Read Aloud 🔊', actionType: 'LISTEN' },
      ],
      timestamp: 'Just now',
    };
  }
}

export const aiService = new AiService();
