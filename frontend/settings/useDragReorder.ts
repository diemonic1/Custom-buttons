import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';

// How close to the edge of the scrolled area the pointer has to be to scroll it, and how fast, in pixels.
const SCROLL_EDGE = 40;
const SCROLL_STEP = 8;

type Drag = { from: number; to: number; offset: number; shift: number };

export function MoveItem<T>(items: T[], from: number, to: number): T[] {
	const result = [...items];
	result.splice(to, 0, ...result.splice(from, 1));
	return result;
}

function FindScrollParent(element: HTMLElement): HTMLElement | null {
	const view = element.ownerDocument.defaultView ?? window;

	for (let parent = element.parentElement; parent; parent = parent.parentElement) {
		if (parent.scrollHeight > parent.clientHeight && /auto|scroll|overlay/.test(view.getComputedStyle(parent).overflowY)) return parent;
	}

	return null;
}

// Dragging the rows of a vertical list with the mouse. The rows must be the only children
// of the list element. The new order is reported once, when the row is dropped.
export function useDragReorder(onMove: (from: number, to: number) => void) {
	const list_ref = useRef<HTMLDivElement>(null);
	const stop_ref = useRef<(() => void) | null>(null);
	const [drag, setDrag] = useState<Drag | null>(null);

	const on_move_ref = useRef(onMove);
	on_move_ref.current = onMove;

	useEffect(() => () => stop_ref.current?.(), []);

	const startDrag = (event: ReactPointerEvent<HTMLDivElement>, from: number) => {
		const list = list_ref.current;
		if (!list || event.button !== 0 || stop_ref.current) return;

		// The settings live in their own window, and the animation frames of the main one may be paused.
		const view = list.ownerDocument.defaultView ?? window;
		const row = event.currentTarget;
		const pointer_id = event.pointerId;
		const scroll_parent = FindScrollParent(list);

		// Everything is measured from the top of the list, so scrolling does not break it.
		const list_top = list.getBoundingClientRect().top;
		const rows = Array.from(list.children, (child) => {
			const rect = child.getBoundingClientRect();
			return { top: rect.top - list_top, height: rect.height };
		});
		const dragged = rows[from];
		const last = rows[rows.length - 1];
		// How far the other rows move to make room: the dragged row and the gap next to it.
		const gap = rows.length > 1 ? rows[1].top - rows[0].top - rows[0].height : 0;
		const grabbed_at = event.clientY - list_top;

		let pointer_y = event.clientY;
		let current: Drag = { from, to: from, offset: 0, shift: dragged.height + gap };
		let frame = 0;

		const update = () => {
			const pointer_offset = pointer_y - list.getBoundingClientRect().top - grabbed_at;
			const offset = Math.min(Math.max(pointer_offset, -dragged.top), last.top + last.height - dragged.top - dragged.height);

			// The row takes the place of a neighbour once its edge has passed the middle of it.
			const top = dragged.top + offset;
			const bottom = top + dragged.height;
			let to = from;
			while (offset < 0 && to > 0 && top < rows[to - 1].top + rows[to - 1].height / 2) to--;
			while (offset > 0 && to < rows.length - 1 && bottom > rows[to + 1].top + rows[to + 1].height / 2) to++;

			if (offset !== current.offset || to !== current.to) {
				current = { ...current, offset, to };
				setDrag(current);
			}
		};

		const tick = () => {
			if (scroll_parent) {
				const area = scroll_parent.getBoundingClientRect();
				const list_area = list.getBoundingClientRect();
				// Only as far as the list itself goes.
				if (pointer_y < area.top + SCROLL_EDGE && list_area.top < area.top) scroll_parent.scrollTop -= SCROLL_STEP;
				else if (pointer_y > area.bottom - SCROLL_EDGE && list_area.bottom > area.bottom) scroll_parent.scrollTop += SCROLL_STEP;
			}

			update();
			frame = view.requestAnimationFrame(tick);
		};

		const onPointerMove = (move: PointerEvent) => {
			if (move.pointerId === pointer_id) pointer_y = move.clientY;
		};

		const stop = () => {
			view.cancelAnimationFrame(frame);
			row.removeEventListener('pointermove', onPointerMove);
			row.removeEventListener('pointerup', onPointerUp);
			row.removeEventListener('pointercancel', stop);
			row.removeEventListener('lostpointercapture', stop);
			stop_ref.current = null;
			setDrag(null);
		};

		const onPointerUp = (up: PointerEvent) => {
			if (up.pointerId !== pointer_id) return;

			pointer_y = up.clientY;
			update();
			const { to } = current;
			stop();
			if (to !== from) on_move_ref.current(from, to);
		};

		row.setPointerCapture(pointer_id);
		row.addEventListener('pointermove', onPointerMove);
		row.addEventListener('pointerup', onPointerUp);
		row.addEventListener('pointercancel', stop);
		row.addEventListener('lostpointercapture', stop);
		stop_ref.current = stop;

		setDrag(current);
		frame = view.requestAnimationFrame(tick);
	};

	const getRowStyle = (index: number): CSSProperties => {
		if (!drag) return { cursor: 'grab', userSelect: 'none' };

		if (index === drag.from) {
			return {
				cursor: 'grabbing',
				userSelect: 'none',
				position: 'relative',
				zIndex: 1,
				transform: `translateY(${drag.offset}px)`,
				background: 'rgba(61, 68, 80, 0.95)',
				boxShadow: '0 4px 12px rgba(0, 0, 0, 0.5)',
			};
		}

		// The rows between the old and the new place make room for the dragged one.
		const shift = index > drag.from && index <= drag.to ? -drag.shift : index < drag.from && index >= drag.to ? drag.shift : 0;
		return { userSelect: 'none', transform: `translateY(${shift}px)`, transition: 'transform 0.15s ease' };
	};

	return { list_ref, startDrag, getRowStyle };
}
