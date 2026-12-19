import { inputSchema } from "../../../../lib/goldenroute/model";
import { recommend } from "../../../../lib/goldenroute/recommendation";
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Malformed JSON" }, { status: 400 });
  }
  const result = inputSchema.safeParse(body);
  if (!result.success)
    return Response.json(
      { error: "Invalid simulation", issues: result.error.issues.map(({ path, message }) => ({ path, message })) },
      { status: 422 },
    );
  return Response.json(recommend(result.data));
}
