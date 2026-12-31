insert into public.call_scripts (key,title,purpose,guide,opening_style) values
('birthday_wish','Birthday wish','wishing you a very happy birthday','Wish them a happy birthday warmly on behalf of the whole fellowship. Say we thank God for their life and pray for grace, joy, good health and success in the new year. Ask how they are celebrating and whether they have any prayer request. If they do, offer to pass it to a human leader. Keep the call short. Do not invent gifts, events or promises.','full')
on conflict (key) do nothing;
