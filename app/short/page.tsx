import { BoardPage } from "@/components/BoardPage";
export const dynamic = "force-dynamic";
export const metadata = { title: "TSW25K Countdown" };
export default function Page() { return <BoardPage board="short" />; }
