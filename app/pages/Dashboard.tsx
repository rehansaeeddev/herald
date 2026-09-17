import { Link } from 'react-router';

export default function Dashboard() {
    return (
        <s-page heading="Dashboard">
            <s-section>
                <s-paragraph>Dashboard — port in progress (Phase 4).</s-paragraph>
            </s-section>
            <s-section heading="Getting started">
                {/* The Setup Wizard is reached from here, not the sidebar nav. */}
                <s-paragraph>
                    New to Herald? <Link to="/wizard">Run the setup wizard</Link>.
                </s-paragraph>
            </s-section>
        </s-page>
    );
}
