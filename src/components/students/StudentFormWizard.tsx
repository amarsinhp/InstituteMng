import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, ChevronLeft, ChevronRight, User, Phone, Users2, Camera, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { StudentFormData, Group } from '@/types/database';
import { Step1BasicInfo } from './steps/Step1BasicInfo';
import { Step2ContactFamily } from './steps/Step2ContactFamily';
import { Step3PhotoDocuments } from './steps/Step3PhotoDocuments';
import { Step4Review } from './steps/Step4Review';

interface StudentFormWizardProps {
  groups: Group[];
  onSubmit: (data: StudentFormData, photoFile?: File) => Promise<void>;
  isLoading?: boolean;
}

const steps = [
  { id: 1, title: 'Basic Info', icon: User },
  { id: 2, title: 'Contact & Family', icon: Phone },
  { id: 3, title: 'Photo', icon: Camera },
  { id: 4, title: 'Review', icon: Check },
];

const STORAGE_KEY = 'student_enrollment_draft';

export function StudentFormWizard({ groups, onSubmit, isLoading }: StudentFormWizardProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [formData, setFormData] = useState<StudentFormData>({
    personal_info: {
      first_name: '',
      middle_name: '',
      last_name: '',
      gender: 'male',
      dob: '',
      age: undefined,
    },
    contact_info: {
      address: {
        street: '',
        city: '',
        state: '',
        pincode: '',
        country: 'India',
      },
      mobile: '',
      email: '',
    },
    family_info: {
      father_name: '',
      father_occupation: '',
      mother_name: '',
      mother_occupation: '',
    },
    group_id: undefined,
  });

  // Load draft from localStorage
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setFormData(parsed.formData);
        if (parsed.currentStep) setCurrentStep(parsed.currentStep);
      } catch (e) {
        console.error('Error loading draft:', e);
      }
    }
  }, []);

  // Auto-save to localStorage
  useEffect(() => {
    const timeout = setTimeout(() => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ formData, currentStep }));
    }, 500);
    return () => clearTimeout(timeout);
  }, [formData, currentStep]);

  const clearDraft = () => {
    localStorage.removeItem(STORAGE_KEY);
  };

  const updateFormData = (updates: Partial<StudentFormData>) => {
    setFormData((prev) => ({ ...prev, ...updates }));
  };

  const handleNext = () => {
    if (currentStep < 4) {
      setCurrentStep((prev) => prev + 1);
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep((prev) => prev - 1);
    }
  };

  const handleSubmit = async () => {
    await onSubmit(formData, photoFile || undefined);
    clearDraft();
  };

  const handlePhotoChange = (file: File | null, preview: string | null) => {
    setPhotoFile(file);
    setPhotoPreview(preview);
  };

  const goToStep = (step: number) => {
    setCurrentStep(step);
  };

  return (
    <div className="w-full max-w-2xl mx-auto">
      {/* Progress Steps */}
      <div className="mb-8">
        <div className="flex items-center justify-between relative">
          {/* Progress Line */}
          <div className="absolute top-5 left-0 right-0 h-0.5 bg-border -z-10">
            <motion.div
              className="h-full gradient-bg"
              initial={{ width: '0%' }}
              animate={{ width: `${((currentStep - 1) / (steps.length - 1)) * 100}%` }}
              transition={{ duration: 0.3 }}
            />
          </div>

          {steps.map((step) => {
            const isCompleted = currentStep > step.id;
            const isCurrent = currentStep === step.id;
            const Icon = step.icon;

            return (
              <div key={step.id} className="flex flex-col items-center">
                <button
                  onClick={() => isCompleted && goToStep(step.id)}
                  disabled={!isCompleted && !isCurrent}
                  className={cn(
                    'w-10 h-10 rounded-full flex items-center justify-center transition-all',
                    isCompleted && 'gradient-bg text-primary-foreground cursor-pointer',
                    isCurrent && 'bg-primary text-primary-foreground ring-4 ring-primary/20',
                    !isCompleted && !isCurrent && 'bg-muted text-muted-foreground'
                  )}
                >
                  {isCompleted ? (
                    <Check className="w-5 h-5" />
                  ) : (
                    <Icon className="w-5 h-5" />
                  )}
                </button>
                <span
                  className={cn(
                    'text-xs mt-2 font-medium',
                    isCurrent ? 'text-primary' : 'text-muted-foreground'
                  )}
                >
                  {step.title}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Form Content */}
      <div className="glass rounded-2xl p-6 md:p-8 min-h-[400px]">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentStep}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2 }}
          >
            {currentStep === 1 && (
              <Step1BasicInfo
                data={formData}
                groups={groups}
                onUpdate={updateFormData}
              />
            )}
            {currentStep === 2 && (
              <Step2ContactFamily data={formData} onUpdate={updateFormData} />
            )}
            {currentStep === 3 && (
              <Step3PhotoDocuments
                photoPreview={photoPreview}
                onPhotoChange={handlePhotoChange}
              />
            )}
            {currentStep === 4 && (
              <Step4Review
                data={formData}
                photoPreview={photoPreview}
                groups={groups}
                onEditStep={goToStep}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Navigation Buttons */}
      <div className="flex justify-between mt-6">
        <Button
          variant="outline"
          onClick={handleBack}
          disabled={currentStep === 1}
          className="gap-2"
        >
          <ChevronLeft className="w-4 h-4" />
          Back
        </Button>

        {currentStep < 4 ? (
          <Button onClick={handleNext} className="gap-2 gradient-bg">
            Next
            <ChevronRight className="w-4 h-4" />
          </Button>
        ) : (
          <Button
            onClick={handleSubmit}
            disabled={isLoading}
            className="gap-2 gradient-bg min-w-32"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Submitting...
              </>
            ) : (
              <>
                <Check className="w-4 h-4" />
                Submit
              </>
            )}
          </Button>
        )}
      </div>
    </div>
  );
}
