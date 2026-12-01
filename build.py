import re
h=open('index.html', encoding='utf-8').read()
css=open('public/cinematic.css', encoding='utf-8').read(); js=open('public/cinematic.js', encoding='utf-8').read()
i=h.rindex('<style>'); j=h.index('</style>',i)+8
h=h[:i]+'<style>\n'+css+'\n</style>'+h[j:]
i=h.index('<script>\n/* SinghRJ Transport — cinematic interactions')
j=h.index('</script>',i)+9
h=h[:i]+'<script>\n'+js+'\n</script>'+h[j:]
open('index.html','w', encoding='utf-8').write(h)
