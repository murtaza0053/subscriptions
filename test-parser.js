// Run: node test-parser.js — checks the bank-alert parser on typical Indian card alerts.
const {parseAlert}=require('./gmail.js');
const T=[
['Thank you for using your HDFC Bank Credit Card ending 1234 for Rs 499.00 at NETFLIX on 16-12-2026 10:00:00.','alerts@hdfcbank.net','HDFC 1234 499 NETFLIX'],
['Rs.649.00 is debited from your HDFC Bank Credit Card ending 1234 towards SWIGGY on 16 Dec, 2026 at 21:10:05.','alerts@hdfcbank.net','HDFC 1234 649 SWIGGY'],
['Your ICICI Bank Credit Card XX9876 has been used for a transaction of INR 1,499.00 on Dec 16, 2026 at 10:00:00. Info: AMAZON PRIME.','credit_cards@icicibank.com','ICICI 9876 1499 AMAZON PRIME'],
['Transaction alert on your Axis Bank credit card. Card no. XX5555 Amount INR 199 Merchant Name YOUTUBE GOOGLE Axis Bank Credit Card','alerts@axisbank.com','Axis 5555 199 YOUTUBE GOOGLE'],
['Rs.2,000.00 spent on your SBI Credit Card ending 4321 at FLIPKART on 16/12/26.','onlinesbicard@sbicard.com','SBI 4321 2000 FLIPKART'],
['INR 299.00 spent on Kotak Credit Card x7777 on 16-Dec-2026 at JIOHOTSTAR. Avl limit','creditcardalerts@kotak.com','Kotak 7777 299 JIOHOTSTAR'],
['Payment of Rs 5,000 has been received on your HDFC Bank Credit Card ending 1234','alerts@hdfcbank.net','null'],
['Your HDFC Bank Credit Card statement for Dec 2026','alerts@hdfcbank.net','null'],
];
let bad=0;for(const [t,f,exp] of T){const p=parseAlert(t,f),got=p?[p.bank,p.last4,p.amount,p.merchant].join(' '):'null';if(got!==exp){bad++;console.log('FAIL',exp,'| got',got)}}
console.log(bad?bad+' failed':'all '+T.length+' pass');process.exit(bad?1:0);
