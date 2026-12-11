import type { AppProps } from "next/app";
import { Component as ReactComponent, type ReactNode } from "react";
import PageError from "@/app/error";
import { sans } from "@/styles/sans";
import { RegisterWorker } from "@/components/auth/register-worker";
import { Layout } from "@/components/original/Layout";
import "@/styles/original/millio.css";
import "@/styles/original/responsive.css";
import "@/styles/demo.css";
import "@/styles/auth.css";

// Preserve the App Router's error screen on this standalone page.
class DemoBoundary extends ReactComponent<{ children: ReactNode }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    return this.state.error ? (
      <PageError error={this.state.error} retry={() => location.reload()} />
    ) : (
      this.props.children
    );
  }
}

export default function DemoApp({ Component, pageProps }: AppProps) {
  return (
    <div className={`${sans.variable} ${sans.className}`}>
      <Layout>
        <DemoBoundary>
          <Component {...pageProps} />
        </DemoBoundary>
      </Layout>
      <RegisterWorker />
    </div>
  );
}
