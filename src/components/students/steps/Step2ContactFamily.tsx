import { MapPin, Phone, Mail, Users } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { StudentFormData } from '@/types/database';

interface Step2ContactFamilyProps {
  data: StudentFormData;
  onUpdate: (updates: Partial<StudentFormData>) => void;
}

export function Step2ContactFamily({ data, onUpdate }: Step2ContactFamilyProps) {
  const updateAddress = (field: string, value: string) => {
    onUpdate({
      contact_info: {
        ...data.contact_info,
        address: { ...data.contact_info.address, [field]: value },
      },
    });
  };

  const updateContact = (field: string, value: string) => {
    onUpdate({
      contact_info: { ...data.contact_info, [field]: value },
    });
  };

  const updateFamily = (field: string, value: string) => {
    onUpdate({
      family_info: { ...data.family_info, [field]: value },
    });
  };

  return (
    <div className="space-y-8">
      {/* Address Section */}
      <div>
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
            <MapPin className="w-5 h-5 text-emerald-500" />
          </div>
          <div>
            <h3 className="text-lg font-semibold">Address</h3>
            <p className="text-sm text-muted-foreground">Student's current residence</p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="street">Street Address</Label>
            <Input
              id="street"
              placeholder="House/Flat No., Street, Landmark"
              value={data.contact_info.address.street || ''}
              onChange={(e) => updateAddress('street', e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="city">City *</Label>
              <Input
                id="city"
                placeholder="City"
                value={data.contact_info.address.city || ''}
                onChange={(e) => updateAddress('city', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="state">State *</Label>
              <Input
                id="state"
                placeholder="State"
                value={data.contact_info.address.state || ''}
                onChange={(e) => updateAddress('state', e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="pincode">Pincode *</Label>
              <Input
                id="pincode"
                placeholder="Pincode"
                inputMode="numeric"
                value={data.contact_info.address.pincode || ''}
                onChange={(e) => updateAddress('pincode', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="country">Country</Label>
              <Input
                id="country"
                placeholder="Country"
                value={data.contact_info.address.country || 'India'}
                onChange={(e) => updateAddress('country', e.target.value)}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Contact Section */}
      <div>
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center">
            <Phone className="w-5 h-5 text-blue-500" />
          </div>
          <div>
            <h3 className="text-lg font-semibold">Contact Details</h3>
            <p className="text-sm text-muted-foreground">How to reach the student</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="mobile">Mobile Number *</Label>
            <Input
              id="mobile"
              type="tel"
              inputMode="tel"
              placeholder="+91 XXXXX XXXXX"
              value={data.contact_info.mobile}
              onChange={(e) => updateContact('mobile', e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email" className="flex items-center gap-2">
              <Mail className="w-4 h-4" />
              Email (Optional)
            </Label>
            <Input
              id="email"
              type="email"
              inputMode="email"
              placeholder="student@email.com"
              value={data.contact_info.email || ''}
              onChange={(e) => updateContact('email', e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Family Section */}
      <div>
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-violet-500/10 flex items-center justify-center">
            <Users className="w-5 h-5 text-violet-500" />
          </div>
          <div>
            <h3 className="text-lg font-semibold">Family Details</h3>
            <p className="text-sm text-muted-foreground">Parent/Guardian information</p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="father_name">Father's Name *</Label>
              <Input
                id="father_name"
                placeholder="Father's full name"
                value={data.family_info.father_name}
                onChange={(e) => updateFamily('father_name', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="father_occupation">Father's Occupation</Label>
              <Input
                id="father_occupation"
                placeholder="e.g., Business, Service"
                value={data.family_info.father_occupation || ''}
                onChange={(e) => updateFamily('father_occupation', e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="mother_name">Mother's Name</Label>
              <Input
                id="mother_name"
                placeholder="Mother's full name"
                value={data.family_info.mother_name || ''}
                onChange={(e) => updateFamily('mother_name', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="mother_occupation">Mother's Occupation</Label>
              <Input
                id="mother_occupation"
                placeholder="e.g., Homemaker, Teacher"
                value={data.family_info.mother_occupation || ''}
                onChange={(e) => updateFamily('mother_occupation', e.target.value)}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
