import { useEffect } from 'react';
import { User, Users, Calendar } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { StudentFormData, Group } from '@/types/database';
import { differenceInYears, parse, isValid } from 'date-fns';

interface Step1BasicInfoProps {
  data: StudentFormData;
  groups: Group[];
  onUpdate: (updates: Partial<StudentFormData>) => void;
}

export function Step1BasicInfo({ data, groups, onUpdate }: Step1BasicInfoProps) {
  const calculateAge = (dob: string) => {
    if (!dob) return undefined;
    const date = parse(dob, 'yyyy-MM-dd', new Date());
    if (!isValid(date)) return undefined;
    return differenceInYears(new Date(), date);
  };

  useEffect(() => {
    if (data.personal_info.dob) {
      const age = calculateAge(data.personal_info.dob);
      if (age !== data.personal_info.age) {
        onUpdate({
          personal_info: { ...data.personal_info, age },
        });
      }
    }
  }, [data.personal_info.dob]);

  const updatePersonalInfo = (field: string, value: string) => {
    onUpdate({
      personal_info: { ...data.personal_info, [field]: value },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl gradient-bg flex items-center justify-center">
          <User className="w-5 h-5 text-primary-foreground" />
        </div>
        <div>
          <h2 className="text-xl font-semibold">Basic Information</h2>
          <p className="text-sm text-muted-foreground">Enter student's personal details</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="space-y-2">
          <Label htmlFor="first_name">First Name *</Label>
          <Input
            id="first_name"
            placeholder="First name"
            value={data.personal_info.first_name}
            onChange={(e) => updatePersonalInfo('first_name', e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="middle_name">Middle Name</Label>
          <Input
            id="middle_name"
            placeholder="Middle name"
            value={data.personal_info.middle_name || ''}
            onChange={(e) => updatePersonalInfo('middle_name', e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="last_name">Last Name *</Label>
          <Input
            id="last_name"
            placeholder="Last name"
            value={data.personal_info.last_name}
            onChange={(e) => updatePersonalInfo('last_name', e.target.value)}
          />
        </div>
      </div>

      <div className="space-y-3">
        <Label>Gender *</Label>
        <RadioGroup
          value={data.personal_info.gender}
          onValueChange={(value) => updatePersonalInfo('gender', value)}
          className="flex gap-4"
        >
          <div className="flex items-center space-x-2">
            <RadioGroupItem value="male" id="male" />
            <Label htmlFor="male" className="flex items-center gap-2 cursor-pointer">
              <span className="text-xl">👨</span> Male
            </Label>
          </div>
          <div className="flex items-center space-x-2">
            <RadioGroupItem value="female" id="female" />
            <Label htmlFor="female" className="flex items-center gap-2 cursor-pointer">
              <span className="text-xl">👩</span> Female
            </Label>
          </div>
          <div className="flex items-center space-x-2">
            <RadioGroupItem value="other" id="other" />
            <Label htmlFor="other" className="flex items-center gap-2 cursor-pointer">
              <span className="text-xl">🧑</span> Other
            </Label>
          </div>
        </RadioGroup>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="dob" className="flex items-center gap-2">
            <Calendar className="w-4 h-4" />
            Date of Birth *
          </Label>
          <Input
            id="dob"
            type="date"
            value={data.personal_info.dob}
            onChange={(e) => updatePersonalInfo('dob', e.target.value)}
            max={new Date().toISOString().split('T')[0]}
          />
        </div>
        <div className="space-y-2">
          <Label>Age</Label>
          <div className="h-10 px-3 py-2 rounded-md border border-input bg-muted/50 flex items-center">
            {data.personal_info.age !== undefined ? (
              <span className="font-medium">{data.personal_info.age} years</span>
            ) : (
              <span className="text-muted-foreground">Auto-calculated</span>
            )}
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="group" className="flex items-center gap-2">
          <Users className="w-4 h-4" />
          Select Group/Branch *
        </Label>
        <Select
          value={data.group_id || ''}
          onValueChange={(value) => onUpdate({ group_id: value })}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select a group" />
          </SelectTrigger>
          <SelectContent>
            {groups.filter((g) => g.is_active).map((group) => (
              <SelectItem key={group.id} value={group.id}>
                {group.name} ({group.type})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
