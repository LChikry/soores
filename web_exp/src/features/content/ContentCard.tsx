type ContentType = "resource" | "guide" | "path";

type ContentCardPros = {
	type: ContentType;
	title: string;
	rankingScore: number;
	durationSeconds: number;
};

export function ContentCard({
	type,
	title,
	rankingScore,
	durationSeconds,
}: ContentCardPros) {
	return (
		<article>
			<h3>{title}</h3>
			<img src="web/src/app/favicon.ico" alt="thumbnail" />
			<p>{type}</p>
			<p>{rankingScore}</p>
			<p>{formatDuration(durationSeconds)}</p>
		</article>
	);
}

/*
Two small dots under the thumbnail, so users can see there’s a second side.
An ⓘ button that flips to the back side. That’s the tap alternative WCAG asks for, and keyboard users can use it too.

.card-faces { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; }
.card-face  { flex: 0 0 100%; scroll-snap-align: start; }

*/

function formatDuration(durationSeconds: number): string {
	let durationMinutes = Math.trunc(durationSeconds / 60);
	const remainingSeconds = durationSeconds % 60;
	let durationHours = Math.trunc(durationMinutes / 60);
	const remainingMinutes = durationMinutes % 60;
	let durationDays = Math.trunc(durationHours / 24);
	const remainingHours = durationHours % 24;

	let formattedDuration = "";
	if (durationDays) {
		formattedDuration = `${durationDays}d`;
		if (remainingHours) {
			formattedDuration = `${formattedDuration} ${remainingHours}h`;
		}
		if (remainingMinutes) {
			formattedDuration = `${formattedDuration} ${remainingMinutes}m`;
		}
		if (remainingSeconds) {
			formattedDuration = `${formattedDuration} ${remainingSeconds}s`;
		}
	} else if (durationHours) {
		formattedDuration = `${durationHours}h`;
		if (remainingMinutes) {
			formattedDuration = `${formattedDuration} ${remainingMinutes}m`;
		}
		if (remainingSeconds) {
			formattedDuration = `${formattedDuration} ${remainingSeconds}s`;
		}
	} else if (durationMinutes) {
		formattedDuration = `${durationMinutes}m`;
		if (remainingSeconds) {
			formattedDuration = `${formattedDuration} ${remainingSeconds}s`;
		}
	} else {
		formattedDuration = `${durationSeconds}s`;
	}

	return formattedDuration;
}
