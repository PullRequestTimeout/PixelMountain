<script lang="ts">
	import { onDestroy } from "svelte";
	import { MAX_VOICE_SECONDS } from "#lib/forms/answers.ts";

	interface Props {
		saved: boolean;
		onrecorded: (file: File) => Promise<void>;
		onremove: () => Promise<void>;
		onbusy: (busy: boolean) => void;
	}

	let { saved, onrecorded, onremove, onbusy }: Props = $props();

	let status = $state<"idle" | "recording" | "saving">("idle");
	let seconds = $state(0);
	let problem = $state("");
	let playback = $state("");
	let recorder: MediaRecorder | undefined;
	let timer: ReturnType<typeof setInterval> | undefined;
	let discarded = false;

	const clock = $derived(`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`);

	async function start() {
		problem = "";
		let stream: MediaStream;
		try {
			stream = await navigator.mediaDevices.getUserMedia({ audio: true });
		} catch {
			problem = "We can't hear your microphone. You can type instead.";
			return;
		}
		const chunks: Blob[] = [];
		recorder = new MediaRecorder(stream);
		recorder.ondataavailable = (event) => chunks.push(event.data);
		recorder.onstop = async () => {
			clearInterval(timer);
			stream.getTracks().forEach((track) => track.stop());
			if (discarded) return;
			// Safari records MP4 and other browsers WebM
			const type = (recorder?.mimeType || "audio/webm").split(";")[0];
			const file = new File(chunks, `voice-note.${type === "audio/mp4" ? "m4a" : "webm"}`, {
				type
			});
			status = "saving";
			try {
				await onrecorded(file);
				playback = URL.createObjectURL(file);
			} catch {
				problem = "That didn't save. Please try again, or type instead.";
			}
			status = "idle";
			onbusy(false);
		};
		seconds = 0;
		status = "recording";
		onbusy(true);
		recorder.start();
		timer = setInterval(() => {
			seconds += 1;
			if (seconds >= MAX_VOICE_SECONDS) stop();
		}, 1000);
	}

	function stop() {
		if (recorder?.state === "recording") recorder.stop();
	}

	async function remove() {
		try {
			await onremove();
			URL.revokeObjectURL(playback);
			playback = "";
		} catch {
			problem = "That didn't work. Please try again.";
		}
	}

	onDestroy(() => {
		discarded = true;
		clearInterval(timer);
		stop();
		if (playback) URL.revokeObjectURL(playback);
	});
</script>

<div class="voice">
	{#if saved && status === "idle"}
		<p class="voice__saved">Voice note saved</p>
		{#if playback}<audio controls src={playback}></audio>{/if}
		<button type="button" class="lnk" onclick={remove}>Delete it</button>
	{:else if status === "recording"}
		<button type="button" class="tap voice__stop" onclick={stop}>
			<span class="voice__dot" aria-hidden="true"></span>
			Stop recording
			<span class="voice__time" aria-hidden="true">{clock}</span>
		</button>
	{:else}
		<button type="button" class="tap" onclick={start} disabled={status === "saving"}>
			<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
				<path
					d="M12 15a4 4 0 0 0 4-4V6a4 4 0 0 0-8 0v5a4 4 0 0 0 4 4ZM5 11a7 7 0 0 0 14 0M12 18v4"
					stroke="currentColor"
					stroke-width="1.75"
					stroke-linecap="round"
				/>
			</svg>
			{status === "saving" ? "Saving…" : "Record your answer instead"}
		</button>
	{/if}
	<p class="voice__problem" role="alert">{problem}</p>
</div>

<style>
	.voice {
		display: grid;
		gap: 10px;
		justify-items: start;
	}

	.voice :global(.tap) {
		width: 100%;
	}

	audio {
		width: 100%;
	}

	.voice__saved {
		font-weight: 500;
	}

	.voice__stop {
		border-color: #e5484d;
	}

	.voice__dot {
		width: 12px;
		height: 12px;
		border-radius: 50%;
		background: #e5484d;
	}

	.voice__time {
		margin-left: auto;
		font-variant-numeric: tabular-nums;
	}

	.voice__problem:empty {
		display: none;
	}
</style>
