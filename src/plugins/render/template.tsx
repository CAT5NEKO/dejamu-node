import { Fragment } from "preact";
import type { ComponentChild } from "preact";
import { renderToStringAsync } from "preact-render-to-string";
import { getHeadChildren } from "./Head.tsx";

export async function template(
  body: string,
  globalData: Record<string, unknown>,
  jsFilePath: string | undefined,
  inlineScript?: string,
  additionalHeadChildren?: ComponentChild[],
): Promise<string> {
  const headChildren = additionalHeadChildren ?? getHeadChildren();
  const flattenedHeadChildren = headChildren.flat();

  const html = `<!doctype html>${
    await renderToStringAsync(
      <html>
        <head>
          <meta charSet="utf-8" />
          <script
            dangerouslySetInnerHTML={{
              __html: Object.entries(globalData)
                .map(([k, v]) => `var ${k} = ${JSON.stringify(v)}`)
                .join(";"),
            }}
          >
          </script>
          {jsFilePath && (
            <script
              src={jsFilePath}
              type="module"
              async
            />
          )}
          {inlineScript && (
            <script
              type="module"
              dangerouslySetInnerHTML={{ __html: inlineScript }}
            />
          )}
          <Fragment>{flattenedHeadChildren}</Fragment>
        </head>
        <body dangerouslySetInnerHTML={{ __html: body }} />
      </html>,
    )
  }`;

  return html;
}
