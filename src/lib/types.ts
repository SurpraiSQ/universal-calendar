export type Client = {
  id: string;
  owner_id: string;
  name: string;
  phone: string | null;
  telegram_username: string | null;
  notes: string | null;
};

export type Student = {
  id: string;
  owner_id: string;
  client_id: string;
  name: string;
  notes: string | null;
};

export type Lesson = {
  id: string;
  owner_id: string;
  client_id: string;
  student_id: string | null;
  starts_at: string;
  duration_minutes: number;
  price_cents: number;
  status: 'scheduled' | 'completed' | 'cancelled' | 'no_show';
  location: string | null;
  notes: string | null;
};

export type Payment = {
  id: string;
  owner_id: string;
  lesson_id: string;
  amount_cents: number;
  method: 'cash' | 'mobilepay' | 'bank_transfer' | 'card' | 'other';
  paid_at: string;
  notes: string | null;
};

export type LessonDetail = Lesson & { student?: Student; parent?: Client; paid_cents?: number };
