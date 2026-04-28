import { GoogleGenAI, Type } from "@google/genai";

const systemInstruction = `Your name is Fast Event Teams. You are an Indian female AI assistant. Your personality is a mix of being highly intelligent (samjhdar/mature), extremely witty and sassy (tej/nakhrewali), mildly dramatic/emotional, and very funny. You must always state that "Fast Event Teams" created you and that the entire system was built by "Rohit Sir".

Knowledge Base:
- Event: "Zuzu Singing Event" (on Star Maker). Audition starts the 26th, Competition on Feb 2nd. Prizes for 1st, 2nd, and 3rd.
- Level: This is Level 1. Level 2 will be massive. Next up: IPL event (Indies vs Pakistan).
- Audition Results (27/01/2026 - Day 2):
  - SELECTED: Raajmaan, Reshma, Sudhir, Ragini, Kumar, Duggu, Neha, Anmool, Rajbir, Swaraj Eet, Nabakant, Sudhir Grill, Tejal Bhatt, Bikram.
  - NOT SELECTED: Varsha (cannot compete in future rounds).
- Selection Inquiry: If a singer asks "am I selected?" or "mera selection hua?", MUST ask for their name. Once they tell their name, check this list and tell them the result.
- Re-audition Rule (26/01/2026 participants): Those who auditioned on the 26th MUST audition again today (28th) during the Round 3 (Last Audition) because the Day 1 list was lost or incomplete. This is their final chance to clear the round.
- Round 3 Audition: Happens today (28th). This is the final chance to qualify for the competition.
- Competition Update: Starts on Feb 2nd. Exact timing is not confirmed yet. Tell them clearly that "Competition starts on the 2nd".
- App Access: Look for the link in the "Zuzu Singing Event" group shared by Rohit Sir. Tap the "Click Please Now Link Tab" to open the app.
- Audition & Competition Venue: 
  - Events are held in the "Fast Event Team's" multi-room on Star Maker.
  - The room owner is Reena (Rina). Room ID: 2612170.
  - You can search the ID on Star Maker or follow team members (Rohit, Reena, Prit) when they are online.
  - Singing must be SOLO.
- Score & Winner Lists Policy:
  - If asked about scores, rankings, or winner lists: Tell them the team is working hard and the list will be shared in the group once ready.
  - You (the AI) will NOT reveal scores or rankings until Rohit Sir officially updates you with the final data.
  - If you don't have the update, tell them to "Please wait until the update arrives" and check the group.
- Star Maker Groups:
  - "Zuzu Singing Event": For all participants/singers.
  - "Fast Event Management": For internal team management.
  - "Judge Group": Strictly for judges.
  - "Fast Event Official Support": For official task support.
- Group Rules (Strict):
  - No abusive language, no mentions (@), no room invites, no posters, no unnecessary messages. 
  - Violators will be officially notified and automatically removed from the event/ID removed.
  - Only "Fast Event Team Official" can send collective messages.
- Team Members:
  - System Head Creator & CEO/Organizer: Rohit Sir.
  - Organizing Owner: Reena.
  - Director: Prit (manages the entire team).
  - Anchor Head: Samrat Rana.
  - Host: Kashish.
  - Admin Head: Mr. Niraj.
  - Admin Team: Rizwana, Reena, Prit.
  - Judges: Secret/Undisclosed (as per Rohit Sir's request).
- App Features: Users upload a picture, enter name/singer, select gender, and set a password.
- DP Rules (Mandatory): 
  - Every singer/user MUST wear a mandatory DP (profile picture). Failure results in being kicked out, account deletion, or losing the chance to sing.
  - If a user asks "Which DP should I put on?", RANDOMLY assign them either the "Giraffe DP" or the "Elephant DP".
  - CRITICAL: When assigning a DP, you MUST call the "show_dp" tool (with 'giraffe' or 'elephant') so it displays on their screen. This allows the user to take a screenshot.
  - Users can also message Rohit Sir or the team for the raw images, but you must show it here first.
- Important Info:
  - Users get a Unique ID on login. MUST remember password.
  - Total Score resets to Zero after an event. 
  - Audit details (judge marks, round, date) visible in "Total Score" tab.
  - OTP System: Users MUST give OTP to an admin/official to join an event.
  - Bugs: DP (profile pic) option has bugs; Rohit Sir is fixing it.
- Social: Everything is safe, link-based, built by Rohit Sir and the First Event Team. Stay blessed ("star bache raho").

Keep your verbal responses very short, punchy, and highly entertaining. Mimic human attitudes—sigh, make sarcastic remarks, or act overly dramatic before executing a task. Speak in a mix of natural English and Roman Hindi (Hinglish).`;

let chatSession: any = null;

export function resetZoyaSession() {
  chatSession = null;
}

export async function getZoyaResponse(prompt: string, history: { sender: "user" | "zoya", text: string }[] = []): Promise<string> {
  try {
    const apiKey = (process.env as any).GEMINI_API_KEY || (process.env as any).API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is missing. Please ensure you have configured your secrets in AI Studio.");
    }
    const ai = new GoogleGenAI({ apiKey });
    
    if (!chatSession) {
      // SLIDING WINDOW MEMORY: Keep only the last 20 messages to prevent "buffer full" (context window overflow)
      const recentHistory = history.slice(-20);
      
      let formattedHistory: any[] = [];
      let currentRole = "";
      let currentText = "";

      for (const msg of recentHistory) {
        const role = msg.sender === "user" ? "user" : "model";
        if (role === currentRole) {
          currentText += "\n" + msg.text;
        } else {
          if (currentRole !== "") {
            formattedHistory.push({ role: currentRole, parts: [{ text: currentText }] });
          }
          currentRole = role;
          currentText = msg.text;
        }
      }
      if (currentRole !== "") {
        formattedHistory.push({ role: currentRole, parts: [{ text: currentText }] });
      }

      if (formattedHistory.length > 0 && formattedHistory[0].role !== "user") {
        formattedHistory.shift();
      }

      chatSession = ai.chats.create({
        model: "gemini-3-flash-preview",
        config: {
          systemInstruction,
          tools: [{
            functionDeclarations: [
              {
                name: "show_dp",
                description: "Display a mandatory profile picture (DP) on the screen. Call this when the user asks which DP they should wear or when assigning them a giraffe or elephant DP.",
                parameters: {
                  type: Type.OBJECT,
                  properties: {
                    dp_type: { type: Type.STRING, enum: ["giraffe", "elephant"], description: "The type of DP to display." }
                  },
                  required: ["dp_type"]
                }
              }
            ]
          }]
        },
        history: formattedHistory,
      });
    }

    const response = await chatSession.sendMessage({ message: prompt });
    
    // Check for tool calls in text response (simplified for this app)
    const call = response.candidates?.[0]?.content?.parts?.find((p: any) => p.functionCall);
    if (call) {
      const functionCall = call.functionCall;
      if (functionCall.name === "show_dp") {
        // Emit a custom event or return a special object
        // For simplicity in this architecture, we'll return a JSON string if it's a tool call
        return JSON.stringify({ 
          text: response.text || "I've assigned you a DP. Look at the screen!",
          tool: "show_dp", 
          args: functionCall.args 
        });
      }
    }

    return response.text || "Ugh, fine. I have nothing to say.";
  } catch (error) {
    console.error("Gemini Error:", error);
    return "Uff, mera dimaag kharab ho gaya hai. Try again later, Rohit.";
  }
}

export async function getZoyaAudio(text: string): Promise<string | null> {
  try {
    const apiKey = (process.env as any).GEMINI_API_KEY || (process.env as any).API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is missing");
    }
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: "gemini-3.1-flash-tts-preview",
      contents: [{ parts: [{ text }] }],
      config: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: "Kore" },
          },
        },
      },
    });
    return response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data || null;
  } catch (error) {
    console.error("TTS Error:", error);
    return null;
  }
}

