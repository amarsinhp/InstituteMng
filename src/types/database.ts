export type BusinessType = 'school' | 'college' | 'coaching' | 'other';

export type AppRole = 'super_admin' | 'org_admin' | 'manager' | 'staff' | 'user';

export type GroupType = 'branch' | 'center' | 'department' | 'class' | 'other';

export interface Address {
  street?: string;
  city?: string;
  state?: string;
  pincode?: string;
  country?: string;
}

export interface Organization {
  id: string;
  name: string;
  owner_name: string;
  email: string;
  phone: string;
  address_json: Address;
  logo_url: string | null;
  business_type: BusinessType;
  registration_number: string | null;
  establishment_year: number | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Profile {
  id: string;
  organization_id: string | null;
  full_name: string | null;
  avatar_url: string | null;
  phone: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserRole {
  id: string;
  user_id: string;
  organization_id: string | null;
  role: AppRole;
  created_at: string;
}

export interface Group {
  id: string;
  organization_id: string;
  name: string;
  type: string;
  location: string | null;
  contact_person: string | null;
  contact_phone: string | null;
  capacity: number | null;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  created_by: string | null;
}

export interface PersonalInfo {
  first_name: string;
  middle_name?: string;
  last_name: string;
  gender: 'male' | 'female' | 'other';
  dob: string;
  date_of_birth?: string;
  age?: number;
}

export interface ContactInfo {
  address: Address;
  mobile: string;
  email?: string;
}

export interface FamilyInfo {
  father_name: string;
  father_occupation?: string;
  mother_name?: string;
  mother_occupation?: string;
}

export interface Student {
  id: string;
  organization_id: string;
  group_id: string | null;
  personal_info: PersonalInfo;
  contact_info: ContactInfo;
  family_info: FamilyInfo;
  photo_url: string | null;
  documents_json: string[];
  enrollment_date: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  created_by: string | null;
}

export interface OrganizationFormData {
  name: string;
  owner_name: string;
  email: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  pincode: string;
  business_type: BusinessType;
  registration_number?: string;
  establishment_year?: number;
}

export interface GroupFormData {
  name: string;
  type: string;
  location?: string;
  contact_person?: string;
  contact_phone?: string;
  capacity?: number;
  description?: string;
}

export interface StudentFormData {
  personal_info: PersonalInfo;
  contact_info: ContactInfo;
  family_info: FamilyInfo;
  group_id?: string;
  photo_url?: string;
}

export type FeeFrequency = 'one_time' | 'monthly' | 'quarterly' | 'yearly';
export type FeeStatus = 'pending' | 'partial' | 'paid' | 'overdue';
export type PaymentMethod = 'cash' | 'upi' | 'card' | 'bank_transfer' | 'cheque';

export interface FeeType {
  id: string;
  organization_id: string;
  name: string;
  description: string | null;
  default_amount: number;
  frequency: FeeFrequency;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  created_by: string | null;
}

export interface Fee {
  id: string;
  organization_id: string;
  student_id: string;
  fee_type_id: string;
  amount: number;
  due_date: string;
  status: FeeStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  // Joined data
  fee_type?: FeeType;
  student?: Student;
}

export interface Payment {
  id: string;
  organization_id: string;
  fee_id: string;
  student_id: string;
  amount: number;
  payment_date: string;
  payment_method: PaymentMethod;
  reference_number: string | null;
  receipt_number: string;
  notes: string | null;
  created_at: string;
  created_by: string | null;
  // Joined data
  fee?: Fee;
  student?: Student;
}

export interface FeeTypeFormData {
  name: string;
  description?: string;
  default_amount: number;
  frequency: FeeFrequency;
}

export interface FeeFormData {
  student_id: string;
  fee_type_id: string;
  amount: number;
  due_date: string;
  notes?: string;
}

export interface PaymentFormData {
  fee_id: string;
  amount: number;
  payment_method: PaymentMethod;
  reference_number?: string;
  notes?: string;
}

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'half_day' | 'holiday' | 'leave';

export interface Attendance {
  id: string;
  organization_id: string;
  student_id: string;
  group_id: string | null;
  date: string;
  check_in_time: string | null;
  check_out_time: string | null;
  status: AttendanceStatus;
  notes: string | null;
  marked_by: string | null;
  created_at: string;
  updated_at: string;
  // Joined data
  student?: Student;
  group?: Group;
}

export interface AttendanceFormData {
  student_id: string;
  status: AttendanceStatus;
  check_in_time?: string;
  check_out_time?: string;
  notes?: string;
}

export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface Schedule {
  id: string;
  organization_id: string;
  group_id: string | null;
  title: string;
  description: string | null;
  subject: string | null;
  teacher_name: string | null;
  day_of_week: DayOfWeek;
  start_time: string;
  end_time: string;
  location: string | null;
  is_recurring: boolean;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  // Joined data
  group?: Group;
}

export interface ScheduleFormData {
  group_id?: string;
  title: string;
  description?: string;
  subject?: string;
  teacher_name?: string;
  day_of_week: DayOfWeek;
  start_time: string;
  end_time: string;
  location?: string;
}

export type NotificationStatus = 'pending' | 'sent' | 'failed';

export interface NotificationLog {
  id: string;
  organization_id: string;
  student_id: string | null;
  notification_type: string;
  recipient_phone: string | null;
  recipient_email: string | null;
  message: string;
  status: NotificationStatus;
  sent_at: string | null;
  created_at: string;
  // Joined data
  student?: Student;
}

// ============= INQUIRY MANAGEMENT TYPES =============

export type SchoolType = 'primary' | 'secondary' | 'higher_secondary' | 'college' | 'other';
export type InquiryStatus = 'new' | 'contacted' | 'follow_up' | 'interested' | 'not_interested' | 'admitted' | 'lost';
export type InquiryPriority = 'hot' | 'warm' | 'cold';
export type InquirySource = 'walk_in' | 'website' | 'social_media' | 'referral' | 'school_visit' | 'online' | 'phone_call' | 'other';
export type FollowUpType = 'call' | 'whatsapp' | 'sms' | 'email' | 'visit' | 'meeting';
export type FollowUpOutcome = 'answered' | 'no_answer' | 'busy' | 'interested' | 'not_interested' | 'callback' | 'converted';

export interface SchoolMaster {
  id: string;
  organization_id: string;
  name: string;
  address_json: Address;
  headmaster_name: string | null;
  headmaster_mobile: string | null;
  headmaster_email: string | null;
  contact_person: string | null;
  contact_phone: string | null;
  school_type: SchoolType;
  board: string | null;
  student_count: number | null;
  notes: string | null;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface SchoolMasterFormData {
  name: string;
  address_json?: Address;
  headmaster_name?: string;
  headmaster_mobile?: string;
  headmaster_email?: string;
  contact_person?: string;
  contact_phone?: string;
  school_type?: SchoolType;
  board?: string;
  student_count?: number;
  notes?: string;
}

export interface Inquiry {
  id: string;
  organization_id: string;
  school_id: string | null;
  group_id: string | null;
  inquiry_number: string;
  inquiry_date: string;
  personal_info: PersonalInfo;
  contact_info: ContactInfo;
  family_info: FamilyInfo;
  source: InquirySource;
  interested_in: string | null;
  expected_joining_date: string | null;
  status: InquiryStatus;
  priority: InquiryPriority;
  assigned_to: string | null;
  notes: string | null;
  last_contact_date: string | null;
  next_follow_up_date: string | null;
  next_follow_up_time: string | null;
  follow_up_notes: string | null;
  admission_date: string | null;
  student_id: string | null;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  // Joined data
  school?: SchoolMaster;
  group?: Group;
  student?: Student;
}

export interface InquiryFormData {
  school_id?: string;
  group_id?: string;
  personal_info: PersonalInfo;
  contact_info: ContactInfo;
  family_info: FamilyInfo;
  source?: InquirySource;
  interested_in?: string;
  expected_joining_date?: string;
  priority?: InquiryPriority;
  assigned_to?: string;
  notes?: string;
  next_follow_up_date?: string;
  next_follow_up_time?: string;
}

export interface InquiryFollowUp {
  id: string;
  inquiry_id: string;
  organization_id: string;
  follow_up_type: FollowUpType;
  follow_up_date: string;
  duration_minutes: number | null;
  outcome: FollowUpOutcome | null;
  notes: string | null;
  next_action: string | null;
  next_follow_up_date: string | null;
  created_by: string | null;
  created_at: string;
}

export interface InquiryFollowUpFormData {
  follow_up_type: FollowUpType;
  duration_minutes?: number;
  outcome?: FollowUpOutcome;
  notes?: string;
  next_action?: string;
  next_follow_up_date?: string;
}
