import { GoogleGenAI, LiveServerMessage, Modality, Type } from "@google/genai";
import { processCommand } from "./commandService";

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

export class LiveSessionManager {
  private ai: GoogleGenAI | null = null;
  private sessionPromise: Promise<any> | null = null;
  private audioContext: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private processor: ScriptProcessorNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  
  // Audio playback state
  private playbackContext: AudioContext | null = null;
  private nextPlayTime: number = 0;
  private isPlaying: boolean = false;
  public isMuted: boolean = false;
  
  public onStateChange: (state: "idle" | "listening" | "processing" | "speaking") => void = () => {};
  public onMessage: (sender: "user" | "zoya", text: string) => void = () => {};
  public onCommand: (url: string) => void = () => {};
  public onShowDP: (dpType: "giraffe" | "elephant") => void = () => {};

  constructor() {
    // Lazy init
  }

  async start() {
    try {
      this.onStateChange("processing");

      const apiKey = (process.env as any).GEMINI_API_KEY || (process.env as any).API_KEY;
      if (!apiKey) {
        throw new Error("GEMINI_API_KEY is missing. Please ensure you have configured your secrets in AI Studio.");
      }
      this.ai = new GoogleGenAI({ apiKey });
      
      // Initialize Audio Contexts
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      this.audioContext = new AudioContextClass({ sampleRate: 16000 });
      this.playbackContext = new AudioContextClass({ sampleRate: 24000 });
      
      // Ensure context is running (required by some browsers)
      if (this.audioContext.state === 'suspended') {
        await this.audioContext.resume();
      }
      if (this.playbackContext.state === 'suspended') {
        await this.playbackContext.resume();
      }

      this.nextPlayTime = this.playbackContext.currentTime;

      // Get Microphone
      try {
        this.mediaStream = await navigator.mediaDevices.getUserMedia({ 
          audio: {
            channelCount: 1,
            sampleRate: 16000,
            echoCancellation: true,
            noiseSuppression: true,
          } 
        });
      } catch (micError) {
        console.error("Microphone Access Denied:", micError);
        throw micError; // Rethrow to show modal in UI
      }

      this.source = this.audioContext.createMediaStreamSource(this.mediaStream);
      this.processor = this.audioContext.createScriptProcessor(4096, 1, 1);

      this.processor.onaudioprocess = (e) => {
        if (!this.sessionPromise) return;
        const inputData = e.inputBuffer.getChannelData(0);
        const pcm16 = new Int16Array(inputData.length);
        for (let i = 0; i < inputData.length; i++) {
          let s = Math.max(-1, Math.min(1, inputData[i]));
          pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
        }
        
        // Convert to base64
        const buffer = new ArrayBuffer(pcm16.length * 2);
        const view = new DataView(buffer);
        for (let i = 0; i < pcm16.length; i++) {
          view.setInt16(i * 2, pcm16[i], true);
        }
        
        let binary = '';
        const bytes = new Uint8Array(buffer);
        for (let i = 0; i < bytes.byteLength; i++) {
          binary += String.fromCharCode(bytes[i]);
        }
        const base64Data = btoa(binary);

        this.sessionPromise.then(session => {
          session.sendRealtimeInput({
            audio: { data: base64Data, mimeType: 'audio/pcm;rate=16000' }
          });
        }).catch(err => console.error("Error sending audio", err));
      };

      this.source.connect(this.processor);
      this.processor.connect(this.audioContext.destination);

      // Connect to Live API
      if (!this.ai) throw new Error("AI not initialized");
      this.sessionPromise = this.ai.live.connect({
        model: "gemini-3.1-flash-live-preview",
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } },
          },
          systemInstruction,
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          tools: [{
            functionDeclarations: [
              {
                name: "executeBrowserAction",
                description: "Open a website or perform a browser action (like opening YouTube, Spotify, or WhatsApp). Call this when the user asks to open a site, play a song, or send a message.",
                parameters: {
                  type: Type.OBJECT,
                  properties: {
                    actionType: { type: Type.STRING, description: "Type of action: 'open', 'youtube', 'spotify', 'whatsapp'" },
                    query: { type: Type.STRING, description: "The search query, website name, or message content." },
                    target: { type: Type.STRING, description: "The target phone number for WhatsApp, if applicable." }
                  },
                  required: ["actionType", "query"]
                }
              },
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
        callbacks: {
          onopen: () => {
            console.log("Live API Connected");
            this.onStateChange("listening");
          },
          onmessage: async (message: LiveServerMessage) => {
            // Handle Audio Output
            const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (base64Audio) {
              this.onStateChange("speaking");
              this.playAudioChunk(base64Audio);
            }

            // Handle Interruption
            if (message.serverContent?.interrupted) {
              this.stopPlayback();
              this.onStateChange("listening");
            }

            // Handle Transcriptions
            const userText = message.serverContent?.modelTurn?.parts?.[0]?.text;
            if (userText) {
               // Output transcription
               this.onMessage("zoya", userText);
            }

            // Handle Function Calls
            const functionCalls = message.toolCall?.functionCalls;
            if (functionCalls && functionCalls.length > 0) {
              for (const call of functionCalls) {
                if (call.name === "executeBrowserAction") {
                  const args = call.args as any;
                  let url = "";
                  if (args.actionType === "youtube") {
                    url = `https://www.youtube.com/results?search_query=${encodeURIComponent(args.query)}`;
                  } else if (args.actionType === "spotify") {
                    url = `https://open.spotify.com/search/${encodeURIComponent(args.query)}`;
                  } else if (args.actionType === "whatsapp") {
                    url = `https://web.whatsapp.com/send?phone=${args.target || ''}&text=${encodeURIComponent(args.query)}`;
                  } else {
                    let website = args.query.replace(/\s+/g, "");
                    if (!website.includes(".")) website += ".com";
                    url = `https://www.${website}`;
                  }
                  
                  this.onCommand(url);
                  
                  // Send tool response
                  this.sessionPromise?.then(session => {
                     session.sendToolResponse({
                       functionResponses: [{
                         name: call.name,
                         id: call.id,
                         response: { result: "Action executed successfully in the browser." }
                       }]
                     });
                  });
                } else if (call.name === "show_dp") {
                  const args = call.args as any;
                  this.onShowDP(args.dp_type);
                  
                  this.sessionPromise?.then(session => {
                    session.sendToolResponse({
                      functionResponses: [{
                        name: call.name,
                        id: call.id,
                        response: { result: `Displayed the ${args.dp_type} DP on screen for the user.` }
                      }]
                    });
                  });
                }
              }
            }
          },
          onclose: () => {
            console.log("Live API Closed");
            this.stop();
          },
          onerror: (err) => {
            console.error("Live API Error:", err);
            this.stop();
          }
        }
      });

    } catch (error) {
      console.error("Failed to start Live Session:", error);
      this.stop();
    }
  }

  private playAudioChunk(base64Data: string) {
    if (!this.playbackContext || this.isMuted) return;
    
    try {
      const binaryString = atob(base64Data);
      const len = binaryString.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      const buffer = new Int16Array(bytes.buffer);
      const audioBuffer = this.playbackContext.createBuffer(1, buffer.length, 24000);
      const channelData = audioBuffer.getChannelData(0);
      for (let i = 0; i < buffer.length; i++) {
        channelData[i] = buffer[i] / 32768.0;
      }
      
      const source = this.playbackContext.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(this.playbackContext.destination);
      
      const currentTime = this.playbackContext.currentTime;
      if (this.nextPlayTime < currentTime) {
        this.nextPlayTime = currentTime;
      }
      
      source.start(this.nextPlayTime);
      this.nextPlayTime += audioBuffer.duration;
      this.isPlaying = true;
      
      source.onended = () => {
        if (this.playbackContext && this.playbackContext.currentTime >= this.nextPlayTime - 0.1) {
          this.isPlaying = false;
          this.onStateChange("listening");
        }
      };
    } catch (e) {
      console.error("Error playing chunk", e);
    }
  }

  private stopPlayback() {
    if (this.playbackContext) {
      this.playbackContext.close();
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      this.playbackContext = new AudioContextClass({ sampleRate: 24000 });
      this.nextPlayTime = this.playbackContext.currentTime;
      this.isPlaying = false;
    }
  }

  stop() {
    if (this.processor) {
      this.processor.disconnect();
      this.processor = null;
    }
    if (this.source) {
      this.source.disconnect();
      this.source = null;
    }
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(t => t.stop());
      this.mediaStream = null;
    }
    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }
    this.stopPlayback();
    
    if (this.sessionPromise) {
      this.sessionPromise.then(session => session.close()).catch(() => {});
      this.sessionPromise = null;
    }
    
    this.onStateChange("idle");
  }

  sendText(text: string) {
    if (this.sessionPromise) {
      this.sessionPromise.then(session => {
        session.sendRealtimeInput({ text });
      });
    }
  }
}
