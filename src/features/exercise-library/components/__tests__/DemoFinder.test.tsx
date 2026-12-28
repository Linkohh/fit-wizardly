import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { DemoFinder } from "../DemoFinder";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

it("keeps the privacy notice for screen readers without showing a disclosure", () => {
  const { container } = render(<DemoFinder initial="" onSelect={vi.fn()} />);
  const notice = screen.getByText("exerciseGuide.demoSearchNotice");
  expect(notice).toHaveClass("sr-only");
  expect(screen.getByRole("searchbox")).toHaveAttribute(
    "aria-describedby",
    notice.id,
  );
  expect(container.querySelector("details")).toBeNull();
});
