import { SectionArticles } from "./SectionArticles";

export default async function SectionArticlesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <SectionArticles sectionId={Number(id)} />;
}
