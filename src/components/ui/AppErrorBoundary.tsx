import React from "react";
import { StatusScreen } from "../../mobile/StatusScreen";

type AppErrorBoundaryProps = {
  children: React.ReactNode;
  resetKey: string;
};

type AppErrorBoundaryState = {
  hasError: boolean;
};

class AppErrorBoundaryInner extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = { hasError: false };

  private handleWindowError = () => {
    this.setState({ hasError: true });
    const bootstrapElement = document.getElementById("app-bootstrap");
    bootstrapElement?.classList.add("is-hidden");
    window.dispatchEvent(new Event("app:ready"));
  };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.error("Application error boundary caught an error", error);
  }

  componentDidMount() {
    window.addEventListener("error", this.handleWindowError);
    window.addEventListener("unhandledrejection", this.handleWindowError);
  }

  componentDidUpdate(prevProps: AppErrorBoundaryProps) {
    if (
      this.state.hasError &&
      prevProps.resetKey !== this.props.resetKey
    ) {
      this.setState({ hasError: false });
    }
  }

  componentWillUnmount() {
    window.removeEventListener("error", this.handleWindowError);
    window.removeEventListener("unhandledrejection", this.handleWindowError);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <StatusScreen
        pose="pomylka"
        title="Сторінка зламалась"
        message="Решта застосунку працює, і дані на місці. Перезавантажте сторінку або поверніться."
        actionLabel="Перезавантажити"
        onAction={() => window.location.reload()}
        more={[
          { label: "Назад", onAction: () => window.history.back() },
          {
            label: "На головну",
            onAction: () => {
              window.location.href = "/dashboard";
            },
          },
        ]}
      />
    );
  }
}

export function AppErrorBoundary({
  children,
  resetKey,
}: AppErrorBoundaryProps) {
  return (
    <AppErrorBoundaryInner resetKey={resetKey}>
      {children}
    </AppErrorBoundaryInner>
  );
}
