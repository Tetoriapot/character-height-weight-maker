import { useEffect, useRef, useState } from "react";
import { MAX_CHARACTERS } from "../lib/character";
import updates from "../data/updates.json";

type Panel = "updates" | "help" | null;

export default function HeaderTools({ theme, onThemeChange }: {
  theme: "light" | "dark"; onThemeChange: (theme: "light" | "dark") => void;
}) {
  const [panel, setPanel] = useState<Panel>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (panel && !dialog.current?.open) dialog.current?.showModal();
    if (!panel && dialog.current?.open) dialog.current.close();
  }, [panel]);

  return <>
    <nav className="header-tools" aria-label="サイトメニュー">
      <button className="header-tool" type="button" aria-haspopup="dialog" onClick={() => setPanel("updates")}>更新情報</button>
      <div className="theme-switch" role="group" aria-label="表示モード">
        <button type="button" aria-label="ライトモード" aria-pressed={theme === "light"} onClick={() => onThemeChange("light")}><span aria-hidden="true">☀</span><span>ライト</span></button>
        <button type="button" aria-label="ダークモード" aria-pressed={theme === "dark"} onClick={() => onThemeChange("dark")}><span aria-hidden="true">☾</span><span>ダーク</span></button>
      </div>
      <button className="header-tool" type="button" aria-haspopup="dialog" onClick={() => setPanel("help")}><span className="help-icon" aria-hidden="true">?</span>Help</button>
    </nav>
    <dialog ref={dialog} className="info-dialog" aria-labelledby="info-title" onCancel={() => setPanel(null)} onClose={() => setPanel(null)} onClick={(event) => { if (event.target === event.currentTarget) setPanel(null); }}>
      <div className="info-dialog-inner">
        <div className="info-dialog-heading"><div><p>CHARACTER MAKER</p><h2 id="info-title">{panel === "updates" ? "更新情報" : "Help · 使い方"}</h2></div><button type="button" className="dialog-close" aria-label="閉じる" autoFocus onClick={() => setPanel(null)}>×</button></div>
        {panel === "updates" ? <div className="update-list">{updates.map((update) => <article key={update.version}>
          <div className="update-meta"><time dateTime={update.date}>{update.date.replaceAll("-", ".")}</time><span>v{update.version}</span></div>
          <h3>{update.title}</h3><ul>{update.items.map((item) => <li key={item}>{item}</li>)}</ul>
        </article>)}</div> : <div className="help-content">
          <section><h3>1. キャラクターを設定する</h3><p>編集するキャラを選び、身長・性別・体型を設定します。「女性」はリボン付きのフリルドレス、「男性」はロングコート、「中性的」はゆったりした袖の服で表示します。</p></section>
          <section>
            <h3>2. 同じ縮尺で比べる</h3>
            <p>初回はAとBの2人です。「キャラを追加」で{MAX_CHARACTERS}人まで増やせます。次回は前回の人数で開きます。</p>
            <p>3人以上では、図の上に最も高い人と低い人の身長差、表にAとの身長差を表示します。Cを比較から外すには、Cを選んで「Cを外す」を押します。</p>
            <p>「横並び」で全員が収まらないときは、図を左右にスクロールできます。「重ねて表示」では足元をそろえ、「最前面」で選んだ人物の輪郭と身長ラベルを強調します。</p>
            <p>「重なり順」で、キャラごとに手前から何番目に表示するかを選べます。1番目が最前面です。人数が多いときは一覧を上下にスクロールしてください。「自動に戻す」を押すと、最前面の人はそのままで、ほかの人は背が低いほど手前に並びます。</p>
            <p>「横のずれ幅」で「一括」を選ぶと、全員の間隔を調整できます。0%で全員の中心が重なり、200%で標準の2倍に広がります。「標準に戻す」を押すと100%に戻ります。</p>
            <p>「横のずれ幅」の「キャラ別」では、各キャラを図の中央から左右に動かせます。中央が0%で、左右の移動範囲の端がそれぞれ100%です。「自動に戻す」を押すと、そのキャラだけ一括設定の位置に戻ります。</p>
            <p>「シルエットの透明度」で「一括」を選ぶと全員の濃さを調整できます。標準は46%です。0%で不透明になり、100%で輪郭も消えます。身長ラベルと身体位置ガイドの濃さは変わりません。</p>
            <p>1人ずつ調整するには「キャラ別」を選びます。人数が多いときは一覧を上下にスクロールしてください。個別に設定した透明度は、最前面の人物を変えてもそのままです。「自動に戻す」を押すと、そのキャラだけ一括設定と人数、前後関係に応じた濃さに戻ります。</p>
            <p>身体位置ガイドをオンにすると、目・肩・腰・膝の位置を確認できます。重ね表示では最前面の人物にガイドを引き、表には全員の数値を表示します。</p>
            <p>「身近な物と比べる」では、Aと選んだ物を並べます。比較用の人物も含め、髪の上端から靴底までの高さが身長に当たります。</p>
          </section>
          <section><h3>3. 保存・共有する</h3><p>PNG保存では結果カードだけを書き出します。背景透過や体重・BMIの非表示にも対応。比較URLには表示中の設定が含まれるため、名前など公開したくない情報にはご注意ください。</p></section>
          <section><h3>保存したキャラはどこにある？</h3><p>設定・キャラ一覧・表示モードは、この端末のブラウザに保存されます。ログインやサーバーへの送信は不要です。ブラウザデータの削除で消え、別端末や移転前のサイトとは自動同期されません。</p></section>
          <section><h3>体重やシルエットについて</h3><p>創作資料用の近似です。体重は体型別のBMIテーブルから計算し、手動入力・固定もできます。健康・成長の評価には使用しないでください。</p></section>
        </div>}
      </div>
    </dialog>
  </>;
}
