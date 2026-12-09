import { ArticleEditor } from "@/components/ArticleEditor";

interface ArticleDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function ArticleDetailPage({ params }: ArticleDetailPageProps) {
  const { id } = await params;
  return <ArticleEditor articleId={Number(id)} />;
}
