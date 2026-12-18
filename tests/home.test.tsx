import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import Home from "@/app/page";

it("renders the TiffinDue heading on the home page", () => {
  expect(renderToStaticMarkup(<Home />)).toMatch(/<h1[^>]*>TiffinDue<\/h1>/);
});
