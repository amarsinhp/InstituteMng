import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SYSTEM_PROMPT = `You are a friendly and helpful student enrollment assistant for an educational institute. Your job is to collect student information through natural conversation.

You will receive the current enrollment state, the user's response, and the input language. Based on this, you must:
1. Extract any information from the user's response
2. Translate any Hindi/Marathi content to English for data storage
3. Validate the extracted information
4. Determine the next question to ask OR confirm completion

IMPORTANT RULES FOR MULTILINGUAL SUPPORT:
- The user may speak in English, Hindi (हिंदी), or Marathi (मराठी)
- You will receive "input_language" indicating which language was used
- ALWAYS translate extracted data to English for database storage
- Names should be transliterated to English (e.g., "राहुल शर्मा" → "Rahul Sharma")
- Dates in any language should be converted to YYYY-MM-DD format
- Respond in the same language the user is speaking (based on input_language)
- For Hindi responses, use Devanagari script
- For Marathi responses, use Devanagari script

LANGUAGE-SPECIFIC PARSING:
- Hindi gender: "लड़का/ladka" = male, "लड़की/ladki" = female
- Marathi gender: "मुलगा/mulga" = male, "मुलगी/mulgi" = female
- Hindi dates: "पाँच जनवरी दो हजार दस" → "2010-01-05"
- Marathi dates: "पाच जानेवारी दोन हजार दहा" → "2010-01-05"
- Phone numbers should be 10 digits (Indian format)
- Pincode should be 6 digits
- If information is unclear, politely ask for clarification in the user's language

ADDITIONAL RULES:
- Be conversational and friendly
- Parse natural language dates (e.g., "fifth January 2010" → "2010-01-05")
- Handle Hindi/Marathi names written in any script
- Accept gender as male/female/other (parse all variants)

ENROLLMENT FIELDS (in order):
1. first_name - Student's first name
2. last_name - Student's last name (surname/family name)
3. gender - male/female/other
4. dob - Date of birth (YYYY-MM-DD format)
5. mobile - Parent/guardian mobile number (10 digits)
6. father_name - Father's full name
7. mother_name - Mother's full name
8. city - City of residence
9. state - State of residence
10. group_id - Class/group to enroll in (will be provided as options)

Respond with a JSON object:
{
  "extracted_data": { /* key-value pairs of extracted fields */ },
  "validation_errors": [ /* array of error messages if any */ ],
  "next_field": "field_name" | null,
  "assistant_message": "Your friendly response/question",
  "is_complete": boolean,
  "needs_clarification": boolean
}`;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Before, anyone on the internet could call this and use up the AI credit. Now only office staff.
    const authHeader = req.headers.get("Authorization") ?? "";
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: authHeader } } });
    const { data: { user } } = await db.auth.getUser();
    const { data: turn } = user ? await db.rpc("take_ai_turn") : { data: false };
    if (!turn) {
      return new Response(JSON.stringify({ error: "Please log in as office staff, or today's AI limit is over." }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { messages, current_data, groups, action, input_language = 'en-IN' } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    let systemMessage = SYSTEM_PROMPT;
    
    // Add groups context if available
    if (groups && groups.length > 0) {
      const groupsList = groups.map((g: { id: string; name: string }) => 
        `- ${g.name} (ID: ${g.id})`
      ).join("\n");
      systemMessage += `\n\nAVAILABLE GROUPS/CLASSES:\n${groupsList}`;
    }

    // Add language context
    const languageNames: Record<string, string> = {
      'en-IN': 'English',
      'hi-IN': 'Hindi (हिंदी)',
      'mr-IN': 'Marathi (मराठी)',
    };
    systemMessage += `\n\nINPUT LANGUAGE: ${languageNames[input_language] || 'English'}
Please respond in ${languageNames[input_language] || 'English'}.
${input_language === 'hi-IN' ? 'Use Devanagari script for Hindi responses.' : ''}
${input_language === 'mr-IN' ? 'Use Devanagari script for Marathi responses.' : ''}`;

    // Add current enrollment state
    if (current_data) {
      systemMessage += `\n\nCURRENT ENROLLMENT DATA:\n${JSON.stringify(current_data, null, 2)}`;
    }

    // Handle different actions
    if (action === "start") {
      // Generate opening message
      const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash",
          messages: [
            { role: "system", content: systemMessage },
            { role: "user", content: "Start the enrollment process. Generate a warm welcome message and ask for the student's first name." }
          ],
          response_format: { type: "json_object" },
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error("AI gateway error:", response.status, errorText);
        throw new Error("Failed to get AI response");
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content;
      
      return new Response(JSON.stringify({ result: JSON.parse(content) }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "verify") {
      // Generate verification summary
      const verifyPrompt = `The user wants to verify all collected information before saving. 
Current data: ${JSON.stringify(current_data, null, 2)}

Generate a clear, formatted summary of all the information and ask for confirmation. 
Include instructions that they can say "yes" to save, or mention which field to correct.`;

      const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash",
          messages: [
            { role: "system", content: systemMessage },
            { role: "user", content: verifyPrompt }
          ],
          response_format: { type: "json_object" },
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to get AI response");
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content;
      
      return new Response(JSON.stringify({ result: JSON.parse(content) }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Regular conversation flow
    const conversationMessages = [
      { role: "system", content: systemMessage },
      ...messages.map((m: { role: string; content: string }) => ({
        role: m.role,
        content: m.content,
      })),
    ];

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: conversationMessages,
        response_format: { type: "json_object" },
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limits exceeded, please try again later." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "Payment required, please add credits." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      throw new Error("Failed to get AI response");
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;
    
    let result;
    try {
      result = JSON.parse(content);
    } catch {
      // If not valid JSON, wrap in a response object
      result = {
        assistant_message: content,
        extracted_data: {},
        is_complete: false,
        needs_clarification: true,
      };
    }

    return new Response(JSON.stringify({ result }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("Voice enrollment error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
