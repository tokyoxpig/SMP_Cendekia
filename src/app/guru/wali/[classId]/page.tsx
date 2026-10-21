import { redirect } from "next/navigation";

export default async function HomeroomIndex({ params }: PageProps<"/guru/wali/[classId]">) {
  const { classId } = await params;
  redirect(`/guru/wali/${classId}/nilai`);
}
