// Ready-made guides. Evidence labels: official | thirdparty | estimate | unverified
// workHours are always our own estimate. waitDays are business days; null means the provider publishes no time.
globalThis.GP_GUIDES = [
{
  id:"notion", name:"Notion", checked:"2026-12-22",
  summary:"You can go live without any review. Notion only reviews you if you want a Marketplace listing.",
  sources:{
    n1:{title:"Notion: Create a public integration",url:"https://developers.notion.com/guides/connections-and-tokens/public-integrations/overview"},
    n2:{title:"Notion: Connections overview",url:"https://developers.notion.com/docs/getting-started"}
  },
  paths:[
    {id:"direct",name:"Connect users directly",plain:"Users connect from inside your product. You are not listed in Notion's Marketplace.",difficulty:"Easy",workHours:[1,3],waitDays:[0,0],waitNote:"A public connection can be used without listing it.",ev:"official",src:"n2"},
    {id:"market",name:"Marketplace listing",plain:"You also appear in Notion's Marketplace.",difficulty:"Medium",workHours:[4,10],waitDays:null,waitNote:"A security review is required. Notion's guide gives no review time.",ev:"official",src:"n1"}
  ],
  ready:[
    {text:"A Notion workspace the company will own long term",ev:"official",src:"n1"},
    {text:"Your connection name",field:"product",ev:"official",src:"n1"},
    {text:"Redirect URI from your developer",field:"redirect",ev:"official",src:"n1"},
    {text:"The list of capabilities you need",ev:"official",src:"n1"},
    {text:"Listing description, category and images",only:["market"],ev:"official",src:"n1"}
  ],
  steps:[
    {text:"Pick the workspace that will own the connection",detail:"It becomes the development workspace and cannot be changed later.",who:"you",ev:"official",src:"n1"},
    {text:"Create the connection",detail:"Developer portal, Developer connections, New connection. Choose OAuth, add redirect URIs, and set Installable in to Any workspace.",who:"you",ev:"official",src:"n1"},
    {text:"Choose the smallest set of capabilities",detail:"An agent can map each product feature to a capability. You confirm the list.",who:"agent",ev:"official",src:"n1"},
    {text:"Copy the client ID and secret into your secret store",detail:"Never paste them into chat, docs or code.",who:"you",ev:"official",src:"n1"},
    {text:"Build and test the connect flow",detail:"An agent can write the code that exchanges the login code for a token.",who:"agent",ev:"official",src:"n1"},
    {text:"Complete the listing and submit for security review",detail:"An agent can draft the text. You submit it.",who:"you",only:["market"],ev:"official",src:"n1"}
  ],
  blockers:[
    {problem:"You picked specific workspaces, and now want a Marketplace listing",fix:"The setting cannot be changed. Create a new connection with Any workspace selected.",ev:"official",src:"n1"},
    {problem:"The connection was created in someone's personal workspace",fix:"Create it again in the company workspace before users connect.",ev:"official",src:"n1"}
  ],
  answers:[
    {label:"Connection name",tpl:"{product}"},
    {label:"Listing description",tpl:"{product} {what} It connects to Notion so that {why}",only:["market"]}
  ],
  unknown:["How long the Marketplace security review takes. Ask Notion before you promise a listing date."]
},
{
  id:"gmail", name:"Gmail", checked:"2026-12-22",
  summary:"Sending email is a medium job. Reading email is a hard one. Ask whether your launch really needs reading.",
  sources:{
    g1:{title:"Google: Verification FAQ and timelines",url:"https://support.google.com/cloud/answer/13463817?hl=en"},
    g2:{title:"Google: Verification requirements",url:"https://support.google.com/cloud/answer/13464321"},
    g3:{title:"Google: Restricted scope verification",url:"https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification"},
    g4:{title:"Google: Gmail API scopes",url:"https://developers.google.com/workspace/gmail/api/auth/scopes"}
  },
  paths:[
    {id:"send",name:"Send email only",plain:"Your product sends on the user's behalf. It cannot read the inbox.",difficulty:"Medium",workHours:[6,12],waitDays:[10,13],waitNote:"Google estimates 10 business days for sensitive scopes and 2 to 3 for brand verification. We add them for the worst case.",ev:"official",src:"g1"},
    {id:"read",name:"Read or change email",plain:"Your product reads, sorts or edits the user's messages.",difficulty:"Hard",workHours:[20,40],waitDays:[30,33],openEnded:true,waitNote:"Google estimates 6 weeks for restricted scopes. A security assessment can add more, and its length is not published.",ev:"official",src:"g1"}
  ],
  ready:[
    {text:"Homepage that explains the product and is not just a login page",field:"site",ev:"official",src:"g2"},
    {text:"Privacy policy on the same domain as the homepage",field:"privacy",ev:"official",src:"g2"},
    {text:"Domain verified in Google Search Console by a project owner or editor",ev:"official",src:"g2"},
    {text:"Demo video showing the full login, the consent screen in English, and each feature",field:"video",ev:"official",src:"g2"},
    {text:"A written reason for every permission, and why a smaller one would not work",field:"why",ev:"official",src:"g2"},
    {text:"A contact email someone checks daily",field:"email",ev:"official",src:"g2"},
    {text:"Budget and owner for a yearly security assessment",only:["read"],ev:"official",src:"g3"}
  ],
  steps:[
    {text:"Decide: send only, or read as well",detail:"This one decision changes the wait more than anything else on this page.",who:"you",ev:"estimate"},
    {text:"Create the Google Cloud project and consent screen",detail:"Use a company account, not a personal one. The company account is our advice.",who:"you",ev:"estimate"},
    {text:"Choose the narrowest scopes",detail:"gmail.send is sensitive. gmail.readonly and gmail.modify are restricted. An agent can match features to scopes.",who:"agent",ev:"official",src:"g4"},
    {text:"Draft the scope reasons and check the privacy policy",detail:"An agent can compare your policy with what Google asks you to disclose.",who:"agent",ev:"official",src:"g2"},
    {text:"Record the demo video",detail:"Name, branding and scopes in the video must match the submission exactly.",who:"you",ev:"official",src:"g2"},
    {text:"Submit for verification",detail:"Someone must watch the contact inbox, because reviewers may ask questions.",who:"you",ev:"official",src:"g2"},
    {text:"Complete the security assessment",detail:"Done by a Google-approved assessor and repeated every year. Needed if restricted data passes through your servers.",who:"you",only:["read"],ev:"official",src:"g3"}
  ],
  blockers:[
    {problem:"You asked for more access than the feature needs",fix:"Drop to the narrowest scope. Google can demand it, and weak reasons can lead to rejection.",ev:"official",src:"g2"},
    {problem:"You launched before approval and hit 100 new users",fix:"The 100-user cap lasts for the project's lifetime and cannot be reset. Hold the public launch until you are verified.",ev:"official",src:"g1"},
    {problem:"The privacy policy link differs between the homepage and the consent screen",fix:"Use exactly the same link in both places.",ev:"official",src:"g2"},
    {problem:"You added a new permission while the review was running",fix:"Freeze the permission list before you submit. New scopes need approval too.",ev:"official",src:"g1"}
  ],
  answers:[
    {label:"App name",tpl:"{product}"},
    {label:"Homepage link",tpl:"{site}"},
    {label:"Privacy policy link",tpl:"{privacy}"},
    {label:"Reason for gmail.send",tpl:"{product} {what} We request gmail.send so that {why} Messages are sent only when the user asks. We do not request permission to read the mailbox.",only:["send"]},
    {label:"Reason for reading email",tpl:"{product} {what} We request read access so that {why} Send-only access would not work because the feature depends on the content of existing messages.",only:["read"]},
    {label:"Demo video link",tpl:"{video}"}
  ],
  unknown:["How long the security assessment takes, and its price. Google says the price is agreed with the assessor.","Whether brand verification and scope verification run one after the other. We added both to be safe."]
},
{
  id:"linkedin", name:"LinkedIn", checked:"2026-12-22",
  summary:"Signing in is quick. Managing company pages needs two separate reviews, and LinkedIn gives no dates.",
  sources:{
    l1:{title:"LinkedIn: Community Management app review",url:"https://learn.microsoft.com/en-us/linkedin/marketing/community-management-app-review?view=li-lms-2026-06"},
    l2:{title:"LinkedIn: Sign in with OpenID Connect",url:"https://learn.microsoft.com/en-us/linkedin/consumer/integrations/self-serve/sign-in-with-linkedin-v2"},
    l3:{title:"LinkedIn Help: Developers platform",url:"https://www.linkedin.com/help/linkedin/answer/112189"},
    l4:{title:"Microsoft: Create a LinkedIn application",url:"https://learn.microsoft.com/en-us/azure/active-directory-b2c/identity-provider-linkedin"},
    l5:{title:"Outstand: LinkedIn API pricing (third party)",url:"https://www.outstand.so/blog/linkedin-api-pricing"}
  },
  paths:[
    {id:"self",name:"Sign in and personal posts",plain:"Users log in with LinkedIn, or post to their own profile.",difficulty:"Easy",workHours:[1,4],waitDays:[0,0],waitNote:"LinkedIn Help says these two products are enabled when you create an app.",ev:"official",src:"l3"},
    {id:"pages",name:"Manage company pages",plain:"Your product posts, reads comments or shows analytics for company pages.",difficulty:"Hard",workHours:[20,40],waitDays:null,waitNote:"Two reviews: Development tier, then Standard tier. LinkedIn's review page gives no time for either.",ev:"official",src:"l1"}
  ],
  ready:[
    {text:"A LinkedIn Page for your company",ev:"official",src:"l4"},
    {text:"App name that contains no part of the LinkedIn name, not even In",field:"product",ev:"official",src:"l1"},
    {text:"App logo",field:"logo",ev:"official",src:"l4"},
    {text:"Privacy policy link",field:"privacy",ev:"official",src:"l4"},
    {text:"Registered legal company name and address",field:"company",only:["pages"],ev:"official",src:"l1"},
    {text:"Verified business email. Personal email addresses fail.",field:"email",only:["pages"],ev:"official",src:"l1"},
    {text:"A super admin of the Page who can verify the app",only:["pages"],ev:"official",src:"l1"},
    {text:"Screen recording of every use case you select",field:"video",only:["pages"],ev:"official",src:"l1"},
    {text:"Test login for LinkedIn's reviewers",only:["pages"],ev:"official",src:"l1"}
  ],
  steps:[
    {text:"Create the app and link it to your company Page",detail:"Enter the app name, Page, privacy policy and logo.",who:"you",ev:"official",src:"l4"},
    {text:"Check the products you need on the Products tab",detail:"Request Sign In with LinkedIn using OpenID Connect if it is not already there.",who:"you",ev:"official",src:"l2"},
    {text:"Check your use case against LinkedIn's restricted list",detail:"An agent can compare your description with the policy. You make the final call.",who:"agent",only:["pages"],ev:"official",src:"l1"},
    {text:"Request Development tier access",detail:"LinkedIn checks your use case, email, company, website and Page.",who:"you",only:["pages"],ev:"official",src:"l1"},
    {text:"Build the full integration",detail:"It must be fully working before you ask for Standard tier.",who:"agent",only:["pages"],ev:"official",src:"l1"},
    {text:"Record the demo and request Standard tier",detail:"Show each use case you selected. Narration is recommended.",who:"you",only:["pages"],ev:"official",src:"l1"}
  ],
  blockers:[
    {problem:"Your application was rejected",fix:"You cannot apply again with the same app. Create a new app and restart from Development tier, so get the first try right.",only:["pages"],ev:"official",src:"l1"},
    {problem:"You applied with a Gmail or other personal address",fix:"Use a verified email on your company domain.",only:["pages"],ev:"official",src:"l1"},
    {problem:"Your company is not legally registered yet",fix:"Only registered organisations are eligible. Launch with sign in and personal posts first.",only:["pages"],ev:"official",src:"l1"},
    {problem:"Your app name includes Linked or In as a brand reference",fix:"Rename it before you apply.",ev:"official",src:"l1"}
  ],
  answers:[
    {label:"App name",tpl:"{product}"},
    {label:"Legal company name",tpl:"{company}",only:["pages"]},
    {label:"Business email",tpl:"{email}",only:["pages"]},
    {label:"Privacy policy link",tpl:"{privacy}"},
    {label:"Use case description",tpl:"{company} builds {product}. {product} {what} We need Community Management access so that {why}",only:["pages"]}
  ],
  unknown:["The review time for both tiers. A third-party guide also reports that LinkedIn publishes none.","Whether sign in always works on day one. We saw this only in a search excerpt of LinkedIn Help, and have not tested it."]
},
{
  id:"instagram", name:"Instagram", checked:"2026-12-22",
  summary:"Your own account works straight away. Connecting customers needs a verified business and an app review.",
  sources:{
    i1:{title:"Meta: App Review for Instagram API",url:"https://developers.facebook.com/documentation/instagram-platform/app-review"},
    i2:{title:"Meta: App Review submission walkthrough",url:"https://developers.facebook.com/docs/app-review/submission-guide/"},
    i3:{title:"Meta: Access levels",url:"https://developers.facebook.com/docs/graph-api/overview/access-levels"},
    i4:{title:"Adeli: Meta app review time (third party)",url:"https://www.tryadeli.com/blog/meta-app-review-time"}
  },
  paths:[
    {id:"own",name:"Your own business account",plain:"The app only works with a business you own or manage.",difficulty:"Easy",workHours:[2,6],waitDays:[0,0],waitNote:"Standard Access is enough and App Review is not required.",ev:"official",src:"i1"},
    {id:"customers",name:"Customers' accounts",plain:"Anyone can connect their own Instagram business account.",difficulty:"Hard",workHours:[20,40],waitDays:[5,34],waitNote:"Sources disagree, so plan for the longer time. Meta's walkthrough says within a week. A December 2026 third-party guide reports up to 20 business days, plus up to 14 for business verification.",ev:"thirdparty",src:"i4"}
  ],
  ready:[
    {text:"An Instagram Business or Creator account",ev:"thirdparty",src:"i4"},
    {text:"Privacy policy link",field:"privacy",only:["customers"],ev:"official",src:"i1"},
    {text:"App icon, 1024 by 1024 pixels, with no Meta logos",field:"logo",only:["customers"],ev:"official",src:"i2"},
    {text:"Business email",field:"email",only:["customers"],ev:"official",src:"i1"},
    {text:"A business that can be verified with Meta",field:"company",only:["customers"],ev:"official",src:"i3"},
    {text:"A screen recording for each permission, 1080p or better",field:"video",only:["customers"],ev:"official",src:"i2"},
    {text:"Written steps so reviewers can log in and test",only:["customers"],ev:"official",src:"i1"}
  ],
  steps:[
    {text:"Create the Meta app and add Instagram",detail:"Start with your own account to prove that the feature works.",who:"you",ev:"official",src:"i1"},
    {text:"Start business verification on day one",detail:"It is the step most likely to hold you up, so do not wait for the build. The order is our advice.",who:"you",only:["customers"],ev:"estimate"},
    {text:"Build the feature and call each permission once",detail:"Meta wants a successful call for every permission within the 30 days before you submit.",who:"agent",only:["customers"],ev:"official",src:"i2"},
    {text:"Write a separate reason for every permission",detail:"An agent can draft them. Meta says not to copy and paste the same text.",who:"agent",only:["customers"],ev:"official",src:"i2"},
    {text:"Record one video per permission",detail:"Show the user granting the permission and your app using it. No audio needed.",who:"you",only:["customers"],ev:"official",src:"i2"},
    {text:"Submit for App Review",detail:"Switch the app to Live only after the review is complete.",who:"you",only:["customers"],ev:"official",src:"i2"}
  ],
  blockers:[
    {problem:"The Request advanced access button is grey",fix:"Make one successful API call with that permission. Meta can take up to 2 days to log it.",only:["customers"],ev:"official",src:"i2"},
    {problem:"A permission has no screen recording",fix:"It will not be approved. Record one for each permission.",only:["customers"],ev:"official",src:"i2"},
    {problem:"You changed app settings after submitting",fix:"That can trigger another review. Freeze the settings first.",only:["customers"],ev:"official",src:"i2"},
    {problem:"Customers cannot connect, but your team can",fix:"You are still on Standard Access, which only covers people with a role on the app.",ev:"official",src:"i3"}
  ],
  answers:[
    {label:"Privacy policy link",tpl:"{privacy}",only:["customers"]},
    {label:"Business email",tpl:"{email}",only:["customers"]},
    {label:"Why the app needs this permission (change it for each one)",tpl:"{product} {what} The permission is needed so that {why} Without it, users could not complete this task inside {product}.",only:["customers"]}
  ],
  unknown:["The current review time. Two sources disagree, and we show both.","How long business verification takes. Meta's page does not say, so we used a third-party report."]
}];
