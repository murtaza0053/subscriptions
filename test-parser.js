// Run: node test-parser.js — checks the bank-alert parser on typical Indian card alerts.
const {parseAlert}=require('./gmail.js');
const T=[
['Thank you for using your HDFC Bank Credit Card ending 1234 for Rs 499.00 at NETFLIX on 16-12-2026 10:00:00.','alerts@hdfcbank.net','HDFC 1234 499 NETFLIX'],
['Rs.649.00 is debited from your HDFC Bank Credit Card ending 1234 towards SWIGGY on 16 Dec, 2026 at 21:10:05.','alerts@hdfcbank.net','HDFC 1234 649 SWIGGY'],
['Your ICICI Bank Credit Card XX9876 has been used for a transaction of INR 1,499.00 on Dec 16, 2026 at 10:00:00. Info: AMAZON PRIME.','credit_cards@icicibank.com','ICICI 9876 1499 AMAZON PRIME'],
['Transaction alert on your Axis Bank credit card. Card no. XX5555 Amount INR 199 Merchant Name YOUTUBE GOOGLE Axis Bank Credit Card','alerts@axisbank.com','Axis 5555 199 YOUTUBE GOOGLE'],
['Rs.2,000.00 spent on your SBI Credit Card ending 4321 at FLIPKART on 16/12/26.','onlinesbicard@sbicard.com','SBI 4321 2000 FLIPKART'],
['INR 299.00 spent on Kotak Credit Card x7777 on 16-Dec-2026 at JIOHOTSTAR. Avl limit','creditcardalerts@kotak.com','Kotak 7777 299 JIOHOTSTAR'],
['We wish to inform you that, Rs.50.00 was spent on your SBI Credit Card ending 7711 at AMAZON PAY on 12/12/26.','onlinesbicard@sbicard.com','SBI 7711 50 AMAZON PAY'],
['Transaction of INR 344.00 on your IndusInd Bank Credit Card ending 4607 at District Dining Cybs is Approved.','transactionalert@indusind.com','IndusInd 4607 344 District Dining Cybs'],
['Rs.250.00 has been debited from account **1234 to VPA swiggy.stores@axb SWIGGY on 16-12-26. Your UPI transaction reference number is 1234.','alerts@hdfcbank.net','HDFC a/c 1234 250 SWIGGY'],
['ICICI Bank Acct XX123 debited for Rs 450.00 on 16-Dec-26; ZOMATO credited. UPI:634512.','alerts@icicibank.com','ICICI a/c 123 450 ZOMATO'],
['Dear UPI user A/C X1234 debited by 1299.0 on date 16Dec26 trf to MYNTRA Refno 123456. If not u? call 1800','donotreply.sbiatm@alerts.sbi.co.in','SBI a/c 1234 1299 MYNTRA'],
['Rs 15,000 debited from a/c XX1234 towards CRED credit card bill payment','alerts@hdfcbank.net','null'],
['Payment of Rs 5,000 has been received on your HDFC Bank Credit Card ending 1234','alerts@hdfcbank.net','null'],
['Your HDFC Bank Credit Card statement for Dec 2026','alerts@hdfcbank.net','null'],
];
let bad=0;for(const [t,f,exp] of T){const p=parseAlert(t,f),got=p?[p.bank,p.last4,p.amount,p.merchant].join(' '):'null';if(got!==exp){bad++;console.log('FAIL',exp,'| got',got)}}
const {categoryOf}=require('./gmail.js');
for(const [m,c] of [['SWIGGY','Food'],['Swiggy Instamart','Groceries'],['MYNTRA','Clothes'],['FLIPKART','Shopping'],['AMAZON PRIME','Entertainment'],['Amazon Pay','Shopping'],['GAURAV JEWELLERS','Jewellery'],['BUNDL TECHNOLOGIES','Food'],['PAYU*MYNTRA','Clothes'],['RANDOM SHOP','Other']])if(categoryOf(m)!==c){bad++;console.log('FAIL category',m,categoryOf(m))}
const {parseOrder}=require('./gmail.js');
for(const [sub,body,from,exp] of [
 ['Your Swiggy order was delivered','Order No: 178234567890 ... Item Total ₹310 Delivery fee ₹35 Grand Total ₹ 345.00','noreply@swiggy.in','Swiggy 345 178234567890'],
 ['Your Instamart order is delivered','Order ID: 98765432 Instamart ... Bill Total ₹ 412','noreply@swiggy.in','Swiggy Instamart 412 98765432'],
 ['Your Myntra order has been placed','Order ID: 1234567-8901234-56 ... Total Amount Rs. 1,299','updates@myntra.com','Myntra 1299 1234567-8901234-56'],
 ['Your receipt from Apple.','ORDER ID MXYZ12345 ... iCloud+ with 50 GB Monthly ... TOTAL ₹ 75.00','no_reply@email.apple.com','Apple 75 MXYZ12345'],
 ['Flat 70% off, deals from ₹199!','Shop now, prices from ₹199','offers@myntra.com','null'],
 ['Refund processed for your order','Refund of ₹499 Total ₹499','noreply@swiggy.in','null'],
]){const o=parseOrder(sub,body,from),got=o?[o.merchant,o.amount,o.orderId].join(' '):'null';if(got!==exp){bad++;console.log('FAIL order',exp,'| got',got)}}
const {appOf}=require('./gmail.js');
for(const [m,a] of [['PAYU*MYNTRA','Myntra'],['BUNDL TECHNOLOGIES','Swiggy'],['Swiggy Instamart','Swiggy Instamart'],['AMAZON PAY INDIA','Amazon'],['Ajio','Ajio'],['GAURAV JEWELLERS',null]])if(appOf(m)!==a){bad++;console.log('FAIL appOf',m,appOf(m))}
const {parseOrder:po}=require('./gmail.js');
const myn=po('Your Myntra order has been placed','Hi Murtaza\nOrder ID: 1234567-8901234\nRoadster Men Black Slim Fit Jeans\nSize: 32 | Qty: 1\n₹1,299\nHRX by Hrithik Roshan Running Shoes\nSize: UK 9 Qty: 1\n₹2,199\nTotal Amount Rs. 3,498\nSold by: XYZ Retail','updates@myntra.com');
if(!myn||myn.items.join(' / ')!=='Roadster Men Black Slim Fit Jeans / HRX by Hrithik Roshan Running Shoes'){bad++;console.log('FAIL items',myn&&myn.items)}
const swg=po('Your Swiggy order was delivered','Order No: 178234567890\nChicken Biryani x 2 ₹500\nGulab Jamun x 1 ₹80\nGrand Total ₹ 610','noreply@swiggy.in');
if(!swg||swg.items.join(' / ')!=='Chicken Biryani / Gulab Jamun'){bad++;console.log('FAIL swiggy items',swg&&swg.items)}
// subscription detection: monthly same-amount repeats yes, big one-off repeats no
const {detectSubs}=require('./gmail.js'),now=Date.UTC(2026,11,17),D=n=>now-n*864e5;
const tx=[[2,499,'NETFLIX'],[33,499,'NETFLIX'],[63,499,'NETFLIX'],[10,95000,'GAURAV JEWELLERS'],[40,95000,'GAURAV JEWELLERS'],[5,640,'SWIGGY'],[90,1200,'SWIGGY'],[20,1499,'AMAZON PRIME'],[385,1499,'AMAZON PRIME']].map(([d,a,m],i)=>({id:'t'+i,date:D(d),amount:a,merchant:m,bank:'HDFC',last4:'1234'}));
const got=detectSubs(tx,now).map(x=>x.last.merchant+':'+x.cycle).sort().join(',');
if(got!=='AMAZON PRIME:yearly,NETFLIX:monthly'){bad++;console.log('FAIL detectSubs got',got)}
console.log(bad?bad+' failed':'all '+T.length+' pass');process.exit(bad?1:0);
// bank promo mails must not become spends
const G=require("./gmail.js");
[['Get Flipkart e-Voucher on Your SBI Credit Card Spends. Spend a total of Rs.5000 or more on your SBI Credit Card XX1102', 'offers@offers.sbicard.com'],
 ['Flipkart GRWM Sale Is ON! 10% off up to ₹750 on Flipkart with your IndusInd Bank Credit Card. Minimum spend ₹3000.', 'creditcards@indusind.com'],
 ['Card xx0953, Rs.500 benefit on your Millennia Card now! Complete 4 transactions.', 'information@mailers.hdfcbank.bank.in'],
 ['your BPCL SBI Card match is complete. limit up to ₹5,00000* — apply', 'creditcard+ratealert@bankbazaar.com']
].forEach(function (c) { var r = G.parseAlert(c[0], c[1]); if (r) { console.log('FAIL promo read as spend:', c[1], r); process.exitCode = 1; } });
var dm = G.parseOrder('Your Myntra exchange order item delivered.Please share feedback', 'Total paid\n₹1165.98\nYou saved\n₹7002.00', 'Myntra Updates <updates@myntra.com>');
if (!dm || dm.amount !== 1165.98) { console.log('FAIL myntra total paid', dm); process.exitCode = 1; }
const ap=G.parseAppleSub('Your Subscription is Confirmed','Apple Subscription Confirmed\nDear Murtaza,\nYou have accepted the following offer:\nLafz Unabridged\nSubscription: Lafz 7 Day Free Trial\nApp: Lafz: Learn Urdu & Poetry - https://apps.apple.com/in/app/id63\nIntroductory Offer: Free for 1 week, starting 12 December 2026\nRenewal Price: ₹299.00/year, starting 19 December 2026\n');
if(!ap||ap.name!=='Lafz'||ap.amount!==299||ap.cycle!=='yearly'||!ap.trial||ap.next.getDate()!==19){console.log('FAIL apple sub',ap);process.exitCode=1}
if(G.parseAppleSub('Your receipt from Apple','Renewal Price: ₹99/month')){console.log('FAIL apple receipt read as sub');process.exitCode=1}
