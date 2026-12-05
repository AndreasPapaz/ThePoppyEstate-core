import type { Metadata } from "next";
import Script from "next/script";
import { Analytics } from "@vercel/analytics/next";
import { dmSans, serriff, serriffCondensed } from "@/fonts";
import { getMetadata, getLocalBusinessJsonLd } from "@/lib/metadata";
import { OpenAiPixelPageViews } from "@/components/OpenAiPixelPageViews";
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
  const jsonLd = getLocalBusinessJsonLd();

  return (
    <html
      lang="en"
      className={`${dmSans.variable} ${serriff.variable} ${serriffCondensed.variable} h-full antialiased`}
    >
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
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
      </body>
    </html>
  );
}
