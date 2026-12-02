import { BoardPage } from "@/components/BoardPage";
export const metadata = { title: "Weekly" };
export default async function Page({ searchParams }: { searchParams: Promise<{ week?: string | string[] }> }) {
  const { week } = await searchParams;
  return <BoardPage board="weekly" week={typeof week === "string" ? week : undefined} />;
}
