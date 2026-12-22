import type { Metadata } from "next";
import Script from "next/script";
import { Analytics } from "@vercel/analytics/next";
import { GoogleAnalytics } from "@next/third-parties/google";
import { dmSans, serriff, serriffCondensed } from "@/fonts";
import { getMetadata, getSiteJsonLd, jsonLdScript } from "@/lib/metadata";
import { OpenAiPixelPageViews } from "@/components/OpenAiPixelPageViews";
import { TikTokPixelPageViews } from "@/components/TikTokPixelPageViews";
import "./globals.css";

export const metadata: Metadata = {
  ...getMetadata({}),
  icons: {
    icon: "/poppyicon.png",
    apple: "/poppyicon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const jsonLd = getSiteJsonLd();

  return (
    <html
      lang="en"
      className={`${dmSans.variable} ${serriff.variable} ${serriffCondensed.variable} h-full antialiased`}
    >
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }}
        />
      </head>
      <body className="min-h-full flex flex-col">
        {children}
        <Analytics />
        {/* OpenAI (ChatGPT ads) pixel. beforeInteractive so window.oaiq exists before OpenAiPixelPageViews runs. */}
        <Script id="openai-pixel" strategy="beforeInteractive">
          {`!function(w,d,s,u){
  if(w.oaiq)return;
  var q=function(){q.q.push(arguments)};
  q.q=[];w.oaiq=q;
  var j=d.createElement(s);j.async=1;j.src=u;
  var f=d.getElementsByTagName(s)[0];
  f.parentNode.insertBefore(j,f);
}(window,document,"script","https://bzrcdn.openai.com/sdk/oaiq.min.js");
oaiq("init",{pixelId:"SmjUZSGozyz3CTv92MLDBE",debug:true});`}
        </Script>
        <OpenAiPixelPageViews />
        {/* TikTok pixel. Page views are sent by TikTokPixelPageViews (so client-side navigations count), not here. */}
        <Script id="tiktok-pixel" strategy="beforeInteractive">
          {`!function (w, d, t) {
  w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie","holdConsent","revokeConsent","grantConsent"],ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(
var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e},ttq.load=function(e,n){var r="https://analytics.tiktok.com/i18n/pixel/events.js",o=n&&n.partner;ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=r,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};n=document.createElement("script")
;n.type="text/javascript",n.async=!0,n.src=r+"?sdkid="+e+"&lib="+t;e=document.getElementsByTagName("script")[0];e.parentNode.insertBefore(n,e)};
  ttq.load('DCCO7QRC77UE19KLT1SG');
}(window, document, 'ttq');`}
        </Script>
        <TikTokPixelPageViews />
      </body>
      {/* Google Analytics 4. SPA page views are tracked by GA4's enhanced measurement (history changes). */}
      <GoogleAnalytics gaId={process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? "G-142XFMCTXW"} />
    </html>
  );
}
