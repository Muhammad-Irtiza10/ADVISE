import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Badge } from "@/components/ui/badge";

describe("Badge component", () => {
  it("renders provided text", () => {
    render(<Badge>Active</Badge>);

    expect(screen.getByText("Active")).toBeInTheDocument();
  });

  it("applies variant style class", () => {
    render(<Badge variant="destructive">Alert</Badge>);

    const badge = screen.getByText("Alert");
    expect(badge.className).toContain("bg-destructive");
  });
});
