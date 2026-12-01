import NavPageHeader from "@/components/NavPageHeader";
import BioscoreApp from "@/components/bioscore/BioscoreApp";

// バイオスコア採点（看護師用）。指示：初めての看護師でも「どこを見て、何を入力するか」が分かること
export default function BioscorePage() {
  return (
    <div className="mx-auto max-w-[1100px] space-y-5">
      <NavPageHeader
        navKey="/bioscore"
        title="バイオスコア採点"
        description="生物学的製剤の導入・切替時の採点（EASI・IGA・PASI など）とカルテ用の記録"
      />
      <div className="rounded-md border border-amber-300 bg-amber-50 px-4 py-2 text-xs text-amber-900">
        スタッフ用の採点補助です。投与の可否・用量は医師が判断します。「院長確認」の表示がある項目は、公的資料でまだ確かめられていない内容です。
      </div>
      <BioscoreApp />
    </div>
  );
}
