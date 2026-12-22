export default function AdSenseAd({ className = 'adsbygoogle', style }) {
  return (
    <>
      <ins
        className={className}
        style={{ display: 'block', ...style }}
        data-ad-client="ca-pub-3597805025517310"
        data-ad-slot="YOUR_AD_SLOT_ID"
        data-ad-format="auto"
        data-full-width-responsive="true"
      ></ins>
      <script>
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      </script>
    </>
  );
}