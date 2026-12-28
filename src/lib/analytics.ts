// Google Analytics 4 (web stream "GNDSF", https://gndsf.ge) for the website only.
// It is not loaded inside the GNDSF / GNDSF Athletes apps (their store listings declare no analytics),
// nor on localhost / Vercel preview URLs. Page changes in the app router are counted by
// GA4 enhanced measurement (browser history events).
export const GA_ID = "G-LBBZHM4JXK";

export const ANALYTICS_SCRIPT = `try{var c=window.Capacitor,u=navigator.userAgent;if(!(c&&c.isNativePlatform&&c.isNativePlatform())&&!/GNDSFApp|GNDSFAthletes/.test(u)&&/(^|\\.)gndsf\\.ge$/.test(location.hostname)){window.dataLayer=window.dataLayer||[];window.gtag=function(){window.dataLayer.push(arguments)};window.gtag("js",new Date());window.gtag("config","${GA_ID}");var s=document.createElement("script");s.async=true;s.src="https://www.googletagmanager.com/gtag/js?id=${GA_ID}";document.head.appendChild(s)}}catch(e){}`;
