import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mic, MicOff, Loader2, RefreshCw, Check, X, Volume2, Languages } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { useSpeechRecognition, LANGUAGE_OPTIONS, SupportedLanguage } from '@/hooks/useSpeechRecognition';
import { VoiceWaveform } from './VoiceWaveform';
import { VoiceChatBubble } from './VoiceChatBubble';
import { VoiceEnrollmentProgress } from './VoiceEnrollmentProgress';
import { supabase } from '@/integrations/supabase/client';
import type { Group, StudentFormData } from '@/types/database';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

interface AIResponse {
  extracted_data?: Record<string, string>;
  validation_errors?: string[];
  next_field?: string | null;
  assistant_message: string;
  is_complete?: boolean;
  needs_clarification?: boolean;
}

interface VoiceEnrollmentProps {
  groups: Group[];
  onComplete: (data: StudentFormData) => void;
  onCancel: () => void;
}

export function VoiceEnrollment({ groups, onComplete, onCancel }: VoiceEnrollmentProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [collectedData, setCollectedData] = useState<Record<string, string>>({});
  const [currentField, setCurrentField] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState<SupportedLanguage>('en-IN');
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const hasStarted = useRef(false);
  
  const {
    transcript,
    interimTranscript,
    isListening,
    isSupported,
    error: speechError,
    startListening,
    stopListening,
    resetTranscript,
  } = useSpeechRecognition({ language: selectedLanguage, continuous: false });

  // Get current language info
  const currentLanguage = LANGUAGE_OPTIONS.find(l => l.value === selectedLanguage);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Start enrollment conversation
  useEffect(() => {
    if (!hasStarted.current) {
      hasStarted.current = true;
      startEnrollment();
    }
  }, []);

  // Process transcript when recording stops
  useEffect(() => {
    if (!isListening && transcript && !isProcessing) {
      processUserInput(transcript);
      resetTranscript();
    }
  }, [isListening, transcript]);

  const speakText = useCallback((text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = selectedLanguage;
      utterance.rate = 0.9;
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utterance);
    }
  }, [selectedLanguage]);

  const startEnrollment = async () => {
    setIsProcessing(true);
    try {
      const { data, error } = await supabase.functions.invoke('voice-enrollment', {
        body: {
          action: 'start',
          groups: groups.map((g) => ({ id: g.id, name: g.name })),
          current_data: {},
          input_language: selectedLanguage,
        },
      });

      if (error) throw error;

      const result = data.result as AIResponse;
      const assistantMessage: Message = {
        id: Date.now().toString(),
        role: 'assistant',
        content: result.assistant_message,
      };
      
      setMessages([assistantMessage]);
      setCurrentField(result.next_field || 'first_name');
      speakText(result.assistant_message);
    } catch (error) {
      console.error('Error starting enrollment:', error);
      toast.error('Failed to start voice enrollment');
    } finally {
      setIsProcessing(false);
    }
  };

  const processUserInput = async (input: string) => {
    if (!input.trim()) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
    };
    setMessages((prev) => [...prev, userMessage]);
    setIsProcessing(true);

    try {
      // Build conversation history for context
      const conversationHistory = [
        ...messages.map((m) => ({ role: m.role, content: m.content })),
        { role: 'user' as const, content: input },
      ];

      const { data, error } = await supabase.functions.invoke('voice-enrollment', {
        body: {
          messages: conversationHistory,
          current_data: collectedData,
          groups: groups.map((g) => ({ id: g.id, name: g.name })),
          action: isVerifying ? 'verify_response' : 'continue',
          input_language: selectedLanguage,
        },
      });

      if (error) throw error;

      const result = data.result as AIResponse;

      // Update collected data
      if (result.extracted_data) {
        setCollectedData((prev) => ({ ...prev, ...result.extracted_data }));
      }

      // Add assistant response
      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: result.assistant_message,
      };
      setMessages((prev) => [...prev, assistantMessage]);
      setCurrentField(result.next_field || null);
      speakText(result.assistant_message);

      // Check if verification is complete
      if (isVerifying && input.toLowerCase().includes('yes')) {
        setIsConfirmed(true);
        setTimeout(() => {
          handleSubmit();
        }, 1500);
      }

      // Check if all fields collected
      if (result.is_complete && !isVerifying) {
        setIsVerifying(true);
        setTimeout(() => {
          initiateVerification();
        }, 2000);
      }
    } catch (error) {
      console.error('Error processing input:', error);
      toast.error('Failed to process your response');
    } finally {
      setIsProcessing(false);
    }
  };

  const initiateVerification = async () => {
    setIsProcessing(true);
    try {
      const { data, error } = await supabase.functions.invoke('voice-enrollment', {
        body: {
          action: 'verify',
          current_data: collectedData,
          groups: groups.map((g) => ({ id: g.id, name: g.name })),
          input_language: selectedLanguage,
        },
      });

      if (error) throw error;

      const result = data.result as AIResponse;
      const assistantMessage: Message = {
        id: Date.now().toString(),
        role: 'assistant',
        content: result.assistant_message,
      };
      
      setMessages((prev) => [...prev, assistantMessage]);
      speakText(result.assistant_message);
    } catch (error) {
      console.error('Error initiating verification:', error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSubmit = () => {
    // Convert collected data to StudentFormData
    const formData: StudentFormData = {
      personal_info: {
        first_name: collectedData.first_name || '',
        middle_name: collectedData.middle_name,
        last_name: collectedData.last_name || '',
        gender: (collectedData.gender as 'male' | 'female' | 'other') || 'male',
        dob: collectedData.dob || '',
      },
      contact_info: {
        address: {
          city: collectedData.city,
          state: collectedData.state,
        },
        mobile: collectedData.mobile || '',
      },
      family_info: {
        father_name: collectedData.father_name || '',
        mother_name: collectedData.mother_name,
      },
      group_id: collectedData.group_id,
    };

    onComplete(formData);
  };

  const handleMicClick = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  const handleRestart = () => {
    setMessages([]);
    setCollectedData({});
    setCurrentField(null);
    setIsVerifying(false);
    setIsConfirmed(false);
    hasStarted.current = false;
    setTimeout(() => {
      hasStarted.current = true;
      startEnrollment();
    }, 100);
  };

  if (!isSupported) {
    return (
      <div className="text-center p-8">
        <MicOff className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
        <h3 className="text-lg font-semibold mb-2">Voice Not Supported</h3>
        <p className="text-muted-foreground mb-4">
          Your browser doesn't support speech recognition. Please use Chrome or Edge.
        </p>
        <Button onClick={onCancel} variant="outline">
          Use Manual Mode
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[70vh] max-h-[600px]">
      {/* Header with progress */}
      <div className="border-b pb-4 mb-4">
        <VoiceEnrollmentProgress
          collectedData={collectedData}
          currentField={currentField}
        />
      </div>

      {/* Chat area */}
      <div className="flex-1 overflow-y-auto space-y-4 mb-4 px-1">
        <AnimatePresence>
          {messages.map((msg, index) => (
            <VoiceChatBubble
              key={msg.id}
              message={msg.content}
              isAssistant={msg.role === 'assistant'}
              isLatest={index === messages.length - 1}
            />
          ))}
        </AnimatePresence>
        
        {isProcessing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex gap-3"
          >
            <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
              <Loader2 className="w-4 h-4 animate-spin" />
            </div>
            <div className="px-4 py-3 rounded-2xl bg-muted rounded-tl-sm">
              <p className="text-sm text-muted-foreground">Thinking...</p>
            </div>
          </motion.div>
        )}
        
        <div ref={messagesEndRef} />
      </div>

      {/* Live transcript */}
      <AnimatePresence>
        {(isListening || interimTranscript) && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="bg-muted/50 rounded-lg p-3 mb-4"
          >
            <div className="flex items-center gap-2 mb-2">
              <VoiceWaveform isActive={isListening} />
              <span className="text-xs text-muted-foreground">
                {isListening ? 'Listening...' : 'Processing...'}
              </span>
            </div>
            {(transcript || interimTranscript) && (
              <p className="text-sm">
                {transcript}
                <span className="text-muted-foreground">{interimTranscript}</span>
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Error display */}
      {speechError && (
        <div className="bg-destructive/10 text-destructive rounded-lg p-3 mb-4 text-sm">
          {speechError}
        </div>
      )}

      {/* Controls */}
      <div className="flex items-center justify-between pt-4 border-t">
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={onCancel}>
            <X className="w-4 h-4 mr-1" />
            Cancel
          </Button>
          <Button variant="outline" size="sm" onClick={handleRestart}>
            <RefreshCw className="w-4 h-4 mr-1" />
            Restart
          </Button>
          
          {/* Language selector */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" disabled={isListening || isProcessing}>
                <Languages className="w-4 h-4 mr-1" />
                {currentLanguage?.nativeLabel}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              {LANGUAGE_OPTIONS.map((lang) => (
                <DropdownMenuItem
                  key={lang.value}
                  onClick={() => setSelectedLanguage(lang.value)}
                  className={selectedLanguage === lang.value ? 'bg-accent' : ''}
                >
                  <span className="mr-2">{lang.nativeLabel}</span>
                  <span className="text-muted-foreground text-xs">({lang.label})</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Main mic button */}
        <motion.button
          onClick={handleMicClick}
          disabled={isProcessing || isConfirmed}
          className={`relative w-16 h-16 rounded-full flex items-center justify-center transition-colors ${
            isListening
              ? 'bg-destructive text-destructive-foreground'
              : 'bg-primary text-primary-foreground'
          } ${isProcessing || isConfirmed ? 'opacity-50 cursor-not-allowed' : ''}`}
          whileTap={{ scale: 0.95 }}
          animate={isListening ? { scale: [1, 1.1, 1] } : {}}
          transition={isListening ? { repeat: Infinity, duration: 1 } : {}}
        >
          {isListening ? (
            <MicOff className="w-6 h-6" />
          ) : (
            <Mic className="w-6 h-6" />
          )}
          
          {isListening && (
            <motion.span
              className="absolute inset-0 rounded-full border-4 border-destructive"
              initial={{ scale: 1, opacity: 1 }}
              animate={{ scale: 1.5, opacity: 0 }}
              transition={{ repeat: Infinity, duration: 1 }}
            />
          )}
        </motion.button>

        <div className="flex gap-2">
          {isSpeaking && (
            <Button variant="ghost" size="sm" disabled>
              <Volume2 className="w-4 h-4 animate-pulse" />
            </Button>
          )}
          {isConfirmed && (
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="w-10 h-10 rounded-full bg-success flex items-center justify-center"
            >
              <Check className="w-5 h-5 text-success-foreground" />
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}
