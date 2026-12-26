// Internetstreams waarmee de server vergelijkt. De frequenties staan in public/masts.json.
const NPO='https://icecast.omroep.nl/',STW='https://playerservices.streamtheworld.com/api/livestream-redirect/';
export const STREAMS={
  radio1:NPO+'radio1-bb-mp3',radio2:NPO+'radio2-bb-mp3','3fm':NPO+'3fm-bb-mp3',klassiek:NPO+'radio4-bb-mp3',funx:NPO+'funx-bb-mp3',
  '538':STW+'RADIO538.mp3',sky:STW+'SKYRADIO.mp3',radio10:STW+'RADIO10.mp3',veronica:STW+'VERONICA.mp3',noordzee:STW+'TLPSTR17.mp3',
  qmusic:'https://stream.qmusic.nl/qmusic/mp3',joe:'https://icecast-qmusicnl-cdp.triple-it.nl/Joe_nl.mp3',
  '100nl':'https://stream.100p.nl/100pctnl.mp3',slam:'https://stream.slam.nl/slam',bnr:'https://stream.bnr.nl/bnr_mp3_128_20',
  yoursafe:'https://radiostream.yoursafe.nl/stream',radionl:'https://stream.radionl.fm/radionl',
  tukker:'https://stream.tukkerfm.nl/tukkerfm',simone:'https://stream.simone.nl/simone',
  noord:'https://media.rtvnoord.nl/icecast/rtvnoord/radio',fryslan:'https://d3pvma9xb2775h.cloudfront.net/icecast/omropfryslan/radio.mp3',
  drenthe:'https://cdn.rtvdrenthe.nl/icecast/rtvdrenthe/rtvradio',oost:'https://d34cg2bnc08ruf.cloudfront.net/icecast/rtvoost/radio-oost-mp3',
  gelderland:'https://d2od87akyl46nm.cloudfront.net/icecast/omroepgelderland/radiogelderland',
  flevoland:'https://stream.omroepflevoland.nl/icecast/omroepflevoland/stream1',
  radiom:'https://d18rwjdhpr8dcw.cloudfront.net/icecast/rtvutrecht/radiomutrecht-bb-mp3',
  nh:'https://ice.cr6.streamzilla.xlcdn.com:8000/sz=nhnieuws=NHRadio_mp3',west:'http://icecast.stream.bbvms.com/omroepwest_radio',
  rijnmond:'https://d2e9xgjjdd9cr5.cloudfront.net/icecast/rijnmond/radio-mp3',
  zeeland:'https://d3isaxd2t6q8zm.cloudfront.net/icecast/omroepzeeland/omroepzeeland_radio',
  brabant:'https://av.omroepbrabant.nl/icecast/omroepbrabant/mp3hq',l1:'https://d34pj260kw1xmk.cloudfront.net/icecast/l1/radio-bb-mp3'};
