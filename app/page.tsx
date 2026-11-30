import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import App from "@/components/App";

export const dynamic = "force-dynamic";

export default async function Page() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");
  const { name, email, image } = session.user;
  return <App user={{ name: name ?? null, email: email ?? null, image: image ?? null }} />;
}
