import { Component, type ReactNode } from 'react';

type Props = {
    /** Changes on navigation (location.key); a new value clears a caught error so
     *  moving to another page always recovers, without remounting the subtree. */
    resetKey: string;
    children: ReactNode;
};

type State = {
    error: Error | null;
    /** One automatic retry has been spent for the current error. */
    autoRetried: boolean;
    resetKey: string;
};

/**
 * Route-level boundary (Fix 3). If rendering the active route throws — today a
 * render error, later a lazy-chunk load failure — it shows "This page didn't load.
 * Retry." in place of the route, instead of leaving the previous page on screen or
 * going blank. One automatic retry is spent first (recovers a transient blip);
 * if it throws again, the manual Retry button is shown. Navigating elsewhere
 * (resetKey changes) always clears the error. The app frame + nav stay mounted —
 * this only replaces the route's own content.
 */
export class RouteBoundary extends Component<Props, State> {
    state: State = { error: null, autoRetried: false, resetKey: this.props.resetKey };

    static getDerivedStateFromError(error: Error): Partial<State> {
        return { error };
    }

    static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
        if (props.resetKey !== state.resetKey) {
            // Navigated to another route — start clean.
            return { error: null, autoRetried: false, resetKey: props.resetKey };
        }
        return null;
    }

    componentDidCatch(error: Error): void {
        console.error('Herald route failed:', error);
        if (!this.state.autoRetried) {
            // Spend the one automatic retry.
            this.setState({ error: null, autoRetried: true });
        }
    }

    private retry = (): void => {
        this.setState({ error: null, autoRetried: false });
    };

    render(): ReactNode {
        if (this.state.error === null) {
            return this.props.children;
        }

        return (
            <s-page heading="This page didn't load">
                <s-section>
                    <s-banner tone="critical" heading="This page didn't load">
                        <s-paragraph>
                            Something interrupted loading this page. Retry, or pick another page from the menu.
                        </s-paragraph>
                        <s-button variant="primary" onClick={this.retry}>
                            Retry
                        </s-button>
                    </s-banner>
                </s-section>
            </s-page>
        );
    }
}
