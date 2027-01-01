import { useQuery } from '@tanstack/react-query';
import { supabase } from '@shared/integrations/supabase/client';

// Student photos are private. This makes a link that works for one hour, only for a user the database permits.
// It accepts the old full links too.
export function useStudentPhoto(photoUrl: string | null | undefined) {
  const path = photoUrl ? photoUrl.split('/student-photos/').pop()!.split('?')[0] : null;
  const { data } = useQuery({
    queryKey: ['student-photo', path],
    enabled: !!path,
    staleTime: 50 * 60 * 1000,
    queryFn: async () => (await supabase.storage.from('student-photos').createSignedUrl(path!, 3600)).data?.signedUrl ?? null,
  });
  return data ?? undefined;
}

// Makes the photo small before upload: a phone photo of 4 MB becomes about 60 KB.
export async function shrinkImage(file: File, max = 640): Promise<Blob> {
  const img = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * k);
  c.height = Math.round(img.height * k);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('image'))), 'image/jpeg', 0.82));
}
