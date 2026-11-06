import { ContentCard } from "@/features/content/ContentCard";
import { getDictionary } from "@/i18n/dictionaries";
import Image from "next/image";

export default async function Home() {
	const dict = await getDictionary();

	return (
		<>
			<h1>{dict.explore.heading}</h1>
			<div className="flex flex-col flex-1 items-center justify-center bg-zinc-50 font-sans dark:bg-black">
				<main>
					<ContentCard
						title="This is an experimental title"
						type="resource"
						rankingScore={60}
						durationSeconds={28620}
					/>
				</main>
			</div>
		</>
	);
}
