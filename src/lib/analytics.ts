// Google tag (Tag Manager container with Google Analytics) for the website only.
// It is not loaded inside the GNDSF / GNDSF Athletes apps (their store listings declare no analytics),
// nor on localhost / Vercel preview URLs.
export const GTM_ID = "GTM-N5PXQXBJ";

export const ANALYTICS_SCRIPT = `try{var c=window.Capacitor,u=navigator.userAgent;if(!(c&&c.isNativePlatform&&c.isNativePlatform())&&!/GNDSFApp|GNDSFAthletes/.test(u)&&/(^|\\.)gndsf\\.ge$/.test(location.hostname)){window.dataLayer=window.dataLayer||[];window.gtag=function(){window.dataLayer.push(arguments)};window.gtag("js",new Date());window.dataLayer.push({"gtm.start":new Date().getTime(),event:"gtm.js"});var s=document.createElement("script");s.async=true;s.src="https://www.googletagmanager.com/gtm.js?id=${GTM_ID}";document.head.appendChild(s)}}catch(e){}`;
