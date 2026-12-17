import { Component, type ReactNode } from 'react';
import { ReportError } from '../services/log';

type Props = { place: string; children?: ReactNode };
type State = { failed: boolean };

// The plugin's buttons are rendered inside Steam's own UI, so an error in them
// must hide only the buttons instead of breaking the Steam window around them.
export class SilentBoundary extends Component<Props, State> {
	state: State = { failed: false };

	static getDerivedStateFromError(): State {
		return { failed: true };
	}

	componentDidCatch(error: Error) {
		ReportError('render-' + this.props.place, `failed to render ${this.props.place}`, error);
	}

	render() {
		return this.state.failed ? null : this.props.children;
	}
}
