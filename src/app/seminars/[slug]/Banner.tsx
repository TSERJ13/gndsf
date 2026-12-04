/* eslint-disable @next/next/no-img-element */
export default function Banner({ seminar }: { seminar: { title: string; coverUrl: string | null } }) {
  if (!seminar.coverUrl) return null;
  return <img src={seminar.coverUrl} alt={seminar.title} className="mt-6 w-full border border-gray-300 object-cover" />;
}
