import { Link } from 'react-router';

export default function NotFound() {
    return (
        <s-page heading="Page not found">
            <s-section>
                <s-paragraph>
                    That page doesn't exist. <Link to="/">Go back to the dashboard</Link>.
                </s-paragraph>
            </s-section>
        </s-page>
    );
}
