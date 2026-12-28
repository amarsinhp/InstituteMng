import { Edit2, User, MapPin, Phone, Users, Calendar, Building2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StudentFormData, Group } from '@/types/database';

interface Step4ReviewProps {
  data: StudentFormData;
  photoPreview: string | null;
  groups: Group[];
  onEditStep: (step: number) => void;
}

export function Step4Review({ data, photoPreview, groups, onEditStep }: Step4ReviewProps) {
  const selectedGroup = groups.find((g) => g.id === data.group_id);
  const fullName = [
    data.personal_info.first_name,
    data.personal_info.middle_name,
    data.personal_info.last_name,
  ]
    .filter(Boolean)
    .join(' ');

  const formatAddress = () => {
    const { address } = data.contact_info;
    return [address.street, address.city, address.state, address.pincode, address.country]
      .filter(Boolean)
      .join(', ');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl gradient-bg flex items-center justify-center">
          <User className="w-5 h-5 text-primary-foreground" />
        </div>
        <div>
          <h2 className="text-xl font-semibold">Review Information</h2>
          <p className="text-sm text-muted-foreground">Verify all details before submission</p>
        </div>
      </div>

      {/* Profile Summary */}
      <div className="flex items-center gap-4 p-4 bg-muted/30 rounded-xl">
        <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center overflow-hidden">
          {photoPreview ? (
            <img src={photoPreview} alt="Student" className="w-full h-full object-cover" />
          ) : (
            <User className="w-10 h-10 text-muted-foreground" />
          )}
        </div>
        <div>
          <h3 className="text-lg font-semibold">{fullName || 'Student Name'}</h3>
          <p className="text-sm text-muted-foreground">
            {data.personal_info.gender.charAt(0).toUpperCase() + data.personal_info.gender.slice(1)}
            {data.personal_info.age && ` • ${data.personal_info.age} years old`}
          </p>
          {selectedGroup && (
            <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary">
              {selectedGroup.name}
            </span>
          )}
        </div>
      </div>

      {/* Basic Info Section */}
      <div className="border border-border rounded-xl overflow-hidden">
        <div className="flex items-center justify-between p-4 bg-muted/30">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-primary" />
            <h4 className="font-medium">Basic Information</h4>
          </div>
          <Button variant="ghost" size="sm" onClick={() => onEditStep(1)} className="gap-1">
            <Edit2 className="w-3 h-3" />
            Edit
          </Button>
        </div>
        <div className="p-4 grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-muted-foreground">Full Name</p>
            <p className="font-medium">{fullName || '-'}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Gender</p>
            <p className="font-medium capitalize">{data.personal_info.gender}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Date of Birth</p>
            <p className="font-medium">{data.personal_info.dob || '-'}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Age</p>
            <p className="font-medium">
              {data.personal_info.age ? `${data.personal_info.age} years` : '-'}
            </p>
          </div>
          <div className="col-span-2">
            <p className="text-muted-foreground">Group/Branch</p>
            <p className="font-medium">{selectedGroup?.name || '-'}</p>
          </div>
        </div>
      </div>

      {/* Contact & Address Section */}
      <div className="border border-border rounded-xl overflow-hidden">
        <div className="flex items-center justify-between p-4 bg-muted/30">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-emerald-500" />
            <h4 className="font-medium">Contact & Address</h4>
          </div>
          <Button variant="ghost" size="sm" onClick={() => onEditStep(2)} className="gap-1">
            <Edit2 className="w-3 h-3" />
            Edit
          </Button>
        </div>
        <div className="p-4 grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-muted-foreground">Mobile</p>
            <p className="font-medium">{data.contact_info.mobile || '-'}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Email</p>
            <p className="font-medium">{data.contact_info.email || '-'}</p>
          </div>
          <div className="col-span-2">
            <p className="text-muted-foreground">Address</p>
            <p className="font-medium">{formatAddress() || '-'}</p>
          </div>
        </div>
      </div>

      {/* Family Section */}
      <div className="border border-border rounded-xl overflow-hidden">
        <div className="flex items-center justify-between p-4 bg-muted/30">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-violet-500" />
            <h4 className="font-medium">Family Details</h4>
          </div>
          <Button variant="ghost" size="sm" onClick={() => onEditStep(2)} className="gap-1">
            <Edit2 className="w-3 h-3" />
            Edit
          </Button>
        </div>
        <div className="p-4 grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-muted-foreground">Father's Name</p>
            <p className="font-medium">{data.family_info.father_name || '-'}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Occupation</p>
            <p className="font-medium">{data.family_info.father_occupation || '-'}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Mother's Name</p>
            <p className="font-medium">{data.family_info.mother_name || '-'}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Occupation</p>
            <p className="font-medium">{data.family_info.mother_occupation || '-'}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
